# Independent learner guide

Independent learners use EduFusion with a Google account and without a university record. A learner account includes the Academic Chatbot, LectureScribe with visual study notes, the Quiz Generator and the Oral Exam. Each task below lists its goal, the steps with the on-screen labels in **bold**, and the expected result.

## Create a learner account

Goal: start using EduFusion as an independent learner.

1. Open EduFusion and select **Create account**.
2. Select **Sign up with Google** and choose your Google account. EduFusion reads only your name and verified email address.
3. On **Set up your learner profile**, choose your **Education level**. **Age** and **Gender** are optional.
4. Select **Start learning**.

Expected result: your dashboard opens with **Welcome**, your name, and one card per tool. A learner account has no student record, course enrollment, grades or academic prediction history. If you are already enrolled at a university that uses EduFusion, sign in with your student account instead; a new learner account does not receive your university records. If the page shows **Signing up with Google is not available right now.**, learner signup is switched off.

## Sign in and manage your devices

Goal: open your dashboard and control where you are signed in.

1. Open EduFusion, select **Sign in** and select **Continue with Google**.
2. Choose the same Google account you signed up with.
3. To review your devices, select your name at the bottom of the sidebar. The **Account & security** page opens.
4. Under **Where you are signed in**, select **Sign out** for one device or **Sign out everywhere**.

Expected result: your dashboard opens. A learner account signs in with Google only. It has no PIN or password, and Google stays linked because it is your only way to sign in.

## Use the study tools

The study tools work the same way as in the Student guide (university-enrolled). Follow the procedures there for these tasks:

- Transcribe a lecture with LectureScribe.
- Study a saved lecture with Lecture Study, when it is enabled.
- Create visual study notes from a lecture video.
- Generate practice questions with the Quiz Generator, including the **Difficulty** slider (**Easy**, **Medium**, **Hard**), the **Question language** choice and the **Practice view**.
- Ask the Academic Chatbot in **General tutoring and shared knowledge** or **My documents** mode.
- Practise with the Oral Exam.

Visual study notes work the same way for learners; creating or retrying a lecture uses your daily lecture allowance and opening notes uses your AI allowance.

Learners do not have course enrollments, so the Lecture Study course option and questions about academic progress in the chatbot do not apply. Generated questions and answers can contain errors; check them against the source.

## Learn about EduPredict

Goal: understand what EduPredict offers.

1. Select **EduPredict** in the sidebar.
2. Read the **For Educational Institutions** page.

Expected result: the page describes EduPredict, the early-warning analytics that partner institutions use for their enrolled students. Learner accounts cannot run predictions or see academic data. The page also lists advisor dashboards, which are planned future work.

## Daily usage limits

Learner accounts have daily limits on tools that use AI processing. Each tool has a personal daily allowance and a capacity shared by all learners. The institution running EduFusion can change these values.

| Allowance | Used by | Your daily default | Shared daily default for all learners |
| --- | --- | --- | --- |
| AI requests | Chatbot questions, Quiz Generator requests, lecture chat and lecture questions, transcription requests, opening visual notes, oral exam feedback | 40 | 2,000 |
| Lecture operations | New transcriptions, saved Lecture Study lectures and their retries, new visual notes and their retries | 3 | 100 |
| Oral exams | Starting an oral exam | 3 | 100 |
| Uploads | Chatbot documents, Quiz Generator files, oral exam study material | 20 | 1,000 |

When you reach your own allowance, the message **You have reached the daily limit for this tool. Please try again later.** appears. When all learners together reach the shared capacity, the message **This tool has reached its daily capacity for public accounts. Please try again later.** appears, even if you still have personal allowance left. Try again the next day. A new account does not add shared capacity.

## Troubleshooting

| Message or problem | Meaning | What to do |
| --- | --- | --- |
| **Signing up with Google is not available right now.** | Learner signup is switched off. | Try again later or contact the institution running EduFusion. |
| **The Google sign-in took too long or was already used.** | The Google step expired. | Start again from **Sign in** or **Create account**. |
| **Your Google email address is not verified.** | Google reports the address as unverified. | Verify the address with Google, then try again. |
| **You have reached the daily limit for this tool.** | Your personal allowance for today is used up. | Try again the next day. |
| **This tool has reached its daily capacity for public accounts.** | The shared learner capacity for today is used up. | Try again the next day. |
| EduPredict shows an information page only. | Predictions need a university enrollment. | Use the other study tools. |
| **That lecture could not be found.** | The lecture was removed or belongs to another account. | Open the lecture from your own **Saved lectures** list. |

Sources: [Google sign-in route](../../backend/src/routes/authGoogle.js), [learner signup page](../../frontend/src/pages/LearnerSignup.jsx), [learner dashboard](../../frontend/src/pages/LearnerHome.jsx), [daily limits](../../backend/src/middleware/limits.js), [route boundaries](../../frontend/src/App.jsx), [English UI strings](../../frontend/src/i18n/en.js).

[Documentation index](../README.md)
