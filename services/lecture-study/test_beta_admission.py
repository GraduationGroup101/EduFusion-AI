import copy
import os
import unittest
from unittest.mock import patch
from engine import Engine


class BetaAdmissionTests(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {'LECTURE_STUDY_EMBEDDINGS': 'false'})
        self.env.start()
        self.addCleanup(self.env.stop)
        self.context = {'kind': 'prepare', 'lecture': {'transcript': 'Routers select paths. ' * 12, 'language': 'en'},
                        'beta_policy': {'operation_id': 'a' * 8 + '-aaaa-aaaa-aaaa-' + 'a' * 12, 'kind': 'prepare'}}
        self.calls = []

    def generate(self, instruction, data, schema):
        self.calls.append(data)
        return {'title': 'Routes', 'summary': 'Routers select paths.', 'concepts': ['Routing'],
                'citations': [data['evidence'][0]['id']]}

    def test_no_admission_means_no_inference(self):
        with self.assertRaisesRegex(RuntimeError, 'canonical admission'):
            Engine(generator=self.generate).run(self.context)
        self.assertEqual(self.calls, [])

    def test_each_generation_requires_an_admission_and_cannot_auto_repair_output(self):
        admissions = []
        engine = Engine(generator=self.generate, admission=admissions.append)
        out = engine.run(self.context)
        self.assertTrue(out['chunks'])
        self.assertEqual(admissions, [{'sequence': 1, 'purpose': 'generation'}])
        context = copy.deepcopy(self.context)
        context['lecture']['language'] = 'ar'
        self.calls.clear()
        with self.assertRaises(ValueError):
            engine.run(context)
        self.assertEqual(len(self.calls), 1)
        # The legacy Arabic repair behavior still makes its two attempts.
        del context['beta_policy']
        self.calls.clear()
        with self.assertRaises(ValueError):
            engine.run(context)
        self.assertEqual(len(self.calls), 2)

    def test_rejected_admission_precedes_model_or_embedding_initialization(self):
        def deny(_value):
            raise RuntimeError('fenced')
        engine = Engine(generator=self.generate, admission=deny)
        with self.assertRaisesRegex(RuntimeError, 'fenced'):
            engine.run(self.context)
        self.assertEqual(self.calls, [])
        engine.use_embeddings = True
        with self.assertRaisesRegex(RuntimeError, 'fenced'):
            engine.run(self.context)
        self.assertIsNone(engine.encoder)

    def test_chat_rechecks_admission_between_relevance_and_answer(self):
        context = {'kind': 'chat', 'lecture': {}, 'chunks': [{'id': 'c0001', 'text': 'Routers select paths.'}],
                   'payload': {'question': 'What selects paths?'},
                   'beta_policy': {**self.context['beta_policy'], 'kind': 'chat'}}
        admissions = []
        def admit(value):
            admissions.append(value)
            if value['sequence'] == 2:
                raise RuntimeError('revoked')
        calls = []
        def generate(*args):
            calls.append(args)
            return {'answerable': True}
        with self.assertRaisesRegex(RuntimeError, 'revoked'):
            Engine(generator=generate, admission=admit).run(context)
        self.assertEqual(len(calls), 1)
        self.assertEqual([a['sequence'] for a in admissions], [1, 2])

    def test_wrong_operation_kind_is_rejected_before_inference(self):
        self.context['beta_policy']['kind'] = 'quiz'
        with self.assertRaises(ValueError):
            Engine(generator=self.generate).run(self.context)
        self.assertEqual(self.calls, [])


if __name__ == '__main__':
    unittest.main()
