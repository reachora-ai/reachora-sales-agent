// The quote handling and human-handoff signals are adapted from Reachora's
// inbound reply rules. Earlier messages are context, never new instructions.
const withoutBlockQuotes = (text) => text.replace(/^[\t ]*>.*$/gmu, ' ')
const withoutInlineQuotes = (text) => text.replace(/“[^”]*”|«[^»]*»|"[^"]*"/gu, ' ').trim()
const humanRequested = /\b(?:speak|talk|connect(?: me)?) (?:with|to) (?:a |an |your )?(?:real |live )?(?:human|person|representative)\b|\b(?:delete|erase) (?:all )?my (?:personal )?data\b|с живым человеком|пусть .{0,35}ответит лично|удалите мои персональные данные/iu
const optOut = /^(?:please[ ,]+)?(?:stop|unsubscribe|отписаться)(?:,? please)?[.!\s]*$|\b(?:unsubscribe me|remove me from (?:your|the) list|stop (?:contacting|messaging|emailing) me|(?:do not|don't|never) (?:contact|message|email) me)\b|(?<!\p{L})(?:не пишите|не пиши больше|отпишите меня)(?!\p{L})/iu
const temporaryDelay = /^(?:(?:please[ ,]+)?(?:do not|don't) (?:contact|message|email|write(?: to)?)(?: me)? (?:before|until)|(?:пожалуйста,? )?не пиш(?:и|ите)(?: мне)? до)\s+/iu
const followUpPrefix = /^(?:please[ ,]+)?(?:(?:check back|follow up|contact me|message me|reach out)(?: again)?|(?:напишите|свяжитесь)(?: со мной| мне)?)\s+/iu
const timing = /^(?:(?:(?:on|in|after|next) )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december)(?: \d{1,2})?(?:,? \d{4})?|tomorrow|later|next (?:week|month)|\d{4}-\d{2}-\d{2}|завтра|позже|на следующей неделе|(?:в |после )?(?:январ[ея]|феврал[ея]|март[ае]|апрел[ея]|ма[ея]|июн[ея]|июл[ея]|август[ае]|сентябр[ея]|октябр[ея]|ноябр[ея]|декабр[ея])|через \d+ (?:дн(?:я|ей)|недел(?:ю|и|ь)))[.!]?$/iu
const commitments = /\b(?:guarantee|discount|sign (?:our|the|a) (?:contract|agreement)|refund|lifetime access)\b|гарант|скидк|подпиш(?:и|ите) договор|возврат денег/iu

function validText(value, limit) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= limit
}

function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || !validText(input.message, 8000)) {
    throw new TypeError('message must be a non-empty string of at most 8,000 characters')
  }
  const facts = input.facts === undefined ? [] : input.facts
  const history = input.history === undefined ? [] : input.history
  if (!Array.isArray(facts) || facts.length > 40 || !facts.every((fact) => validText(fact, 1000))) {
    throw new TypeError('facts must contain at most 40 non-empty strings of at most 1,000 characters')
  }
  if (!Array.isArray(history) || history.length > 20 || !history.every((turn) =>
    turn && ['seller', 'buyer'].includes(turn.role) && validText(turn.text, 2000))) {
    throw new TypeError('history must contain at most 20 seller or buyer turns of at most 2,000 characters')
  }
  return {
    message: input.message.trim(),
    facts: facts.map((fact) => fact.trim()),
    history: history.map(({ role, text }) => ({ role, text: text.trim() })),
  }
}

export async function reviewReply(input, { proposeDraft } = {}) {
  const context = validate(input)
  const unblocked = withoutBlockQuotes(context.message).replace(/’/gu, "'").trim()
  const text = withoutInlineQuotes(unblocked)
  const delay = temporaryDelay.exec(text)
  const remaining = delay ? text.slice(delay[0].length) : text
  if (optOut.test(remaining)) return { action: 'do_not_contact', reason: 'Explicit stop request' }
  const quoted = (unblocked.match(/“[^”]*”|«[^»]*»|"[^"]*"/gu) ?? [])
    .map((quote) => quote.slice(1, -1).trim())
  if (quoted.some((quote) => optOut.test(quote) || humanRequested.test(quote))) {
    return { action: 'human_review', reason: 'Quoted stop, human, or privacy request' }
  }
  if (humanRequested.test(text)) return { action: 'human_review', reason: 'Human or privacy request' }
  if (commitments.test(text)) return { action: 'human_review', reason: 'Commercial commitment' }
  if (delay) {
    return timing.test(remaining)
      ? { action: 'follow_up', request: text }
      : { action: 'human_review', reason: 'Contact pause needs review' }
  }
  const followUp = followUpPrefix.exec(text)
  if (followUp) {
    return timing.test(text.slice(followUp[0].length))
      ? { action: 'follow_up', request: text }
      : { action: 'human_review', reason: 'Follow-up timing needs review' }
  }
  if (!text || !proposeDraft || !context.facts.length) {
    return { action: 'human_review', reason: 'Review and approved facts needed for a draft' }
  }
  const proposed = await proposeDraft(context)
  if (proposed?.disposition === 'draft' && validText(proposed.draft, 1600)) {
    return { action: 'review_draft', draft: proposed.draft.trim() }
  }
  return { action: 'human_review', reason: 'Model did not provide a usable draft' }
}
