const messages = {
  account_service_unavailable: ['Your account could not be checked right now. Please try again shortly.', 'تعذر التحقق من حسابك الآن. أعد المحاولة بعد قليل.'],
  generation_truncated: ['The answer could not be completed. Retry or ask a more focused question.', 'لم تكتمل الإجابة. أعد المحاولة أو اطرح سؤالًا أكثر تحديدًا.'],
  generation_empty: ['No answer was returned. You can retry your question.', 'لم تصل إجابة. يمكنك إعادة محاولة سؤالك.'],
  provider_invalid_response: ['The answer could not be read. You can retry your question.', 'تعذر عرض الإجابة. يمكنك إعادة محاولة سؤالك.'],
  provider_rate_limited: ['The assistant is busy. Please wait a little before retrying.', 'المساعد مشغول. انتظر قليلًا قبل إعادة المحاولة.'],
  chatbot_busy: ['The assistant is helping another learner. Please retry shortly.', 'المساعد يساعد طالبًا آخر. أعد المحاولة بعد قليل.'],
  request_rate_limited: ['You have sent several questions. Please wait before trying again.', 'أرسلت عدة أسئلة. انتظر قليلًا قبل المحاولة مجددًا.'],
  provider_timeout: ['The answer took too long. Check your conversation before retrying.', 'استغرقت الإجابة وقتًا طويلًا. راجع محادثتك قبل إعادة المحاولة.'],
  request_timeout: ['The request timed out. An answer may have completed; check your conversation before retrying.', 'انتهت مهلة الطلب. ربما اكتملت الإجابة؛ راجع محادثتك قبل إعادة المحاولة.'],
  provider_unavailable: ['The assistant could not generate an answer right now. Please try again shortly.', 'تعذر إنشاء إجابة الآن. أعد المحاولة بعد قليل.'],
  provider_authentication_failed: ['The assistant needs attention from support. Please try again later.', 'يحتاج المساعد إلى مراجعة من الدعم. حاول لاحقًا.'],
  provider_access_denied: ['The assistant cannot answer this request right now. Please contact support.', 'لا يستطيع المساعد الإجابة عن هذا الطلب الآن. تواصل مع الدعم.'],
  provider_request_rejected: ['The assistant could not answer this question. Try rephrasing it.', 'تعذر على المساعد الإجابة عن هذا السؤال. جرّب إعادة صياغته.'],
  chatbot_identity_failed: ['Your assistant access could not be verified. Please contact support.', 'تعذر التحقق من وصولك إلى المساعد. تواصل مع الدعم.'],
  chatbot_configuration_error: ['The assistant needs attention from support. Please try again later.', 'يحتاج المساعد إلى مراجعة من الدعم. حاول لاحقًا.'],
  chatbot_internal_error: ['The assistant could not complete this question. Please try again later.', 'تعذر على المساعد إكمال هذا السؤال. حاول لاحقًا.'],
  free_feature_unavailable: ['This feature is not available on the free plan yet. Your saved work is preserved.', 'هذه الميزة غير متاحة في الخطة المجانية بعد. عملك المحفوظ باقٍ كما هو.'],
  permission_denied: ['You do not have access to this resource. Check your selection or contact support.', 'ليس لديك صلاحية لهذا المصدر. راجع اختيارك أو تواصل مع الدعم.'],
  invalid_request: ['Please check your question and selected documents.', 'راجع سؤالك والمستندات التي اخترتها.'],
  not_found: ['A selected resource is no longer available. Please check your selection.', 'أحد المصادر المختارة لم يعد متاحًا. راجع اختيارك.'],
  source_changed: ['Your sources changed. Check your selection before retrying.', 'تغيرت مصادرك. راجع اختيارك قبل إعادة المحاولة.'],
  request_too_large: ['The question or document is too large. Please shorten it.', 'السؤال أو المستند كبير جدًا. يرجى تقصيره.'],
  connection_lost: ['The connection was interrupted. Your question stays here; retry when the connection returns.', 'انقطع الاتصال. سيبقى سؤالك هنا؛ أعد المحاولة عند عودة الاتصال.'],
  chatbot_not_ready: ['The assistant is temporarily unavailable. Your question stays here.', 'المساعد غير متاح مؤقتًا. سيبقى سؤالك هنا.'],
};
export const isChatCancellation = error => error?.code === 'ERR_CANCELED' || error?.name === 'AbortError' || error?.name === 'CanceledError';
export function chatbotFailure(error, question) {
  const data = error.response?.data;
  let code = typeof data?.code === 'string' && Object.hasOwn(messages, data.code) ? data.code : null;
  if (data?.code === 'chatbot_unreachable') code = 'connection_lost';
  if (!code) code = ['ECONNABORTED', 'ETIMEDOUT'].includes(error.code) ? 'request_timeout'
    : !error.response || error.response.status >= 500 ? 'connection_lost'
    : error.response.status === 429 ? 'request_rate_limited'
    : [401, 403].includes(error.response.status) ? 'permission_denied' : 'invalid_request';
  const arabic = /[\u0600-\u06ff]/.test(question);
  const seconds = Number(data?.retry_after_seconds || error.response?.headers?.['retry-after']);
  return { code, text: messages[code][arabic ? 1 : 0], arabic,
    connectivityFailure: ['connection_lost', 'chatbot_not_ready'].includes(code),
    provesReachable: code.startsWith('generation_') || code.startsWith('provider_') || code === 'chatbot_busy',
    retryable: data?.retryable !== false && !['free_feature_unavailable', 'permission_denied', 'invalid_request', 'not_found', 'request_too_large',
      'provider_authentication_failed', 'provider_access_denied', 'chatbot_identity_failed', 'chatbot_configuration_error'].includes(code),
    retryAfterSeconds: Number.isFinite(seconds) && seconds > 0 ? Math.min(900, Math.ceil(seconds)) : 0 };
}
