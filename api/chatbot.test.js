const assert = require('node:assert/strict');
const test = require('node:test');
const {
  buildGeminiRequest,
  generateChatReply,
  getInstantReply,
  generateOllamaReply,
  getChatProviderFailure,
  getOllamaProviderFailure,
  getOllamaStatus,
  validateMessages,
  warmOllamaModel,
} = require('./chatbot');

test('validates and trims a Hindi user message', () => {
  assert.deepEqual(validateMessages([{role: 'user', content: '  गेहूँ में पानी कब दें?  '}]), [
    {role: 'user', content: 'गेहूँ में पानी कब दें?'},
  ]);
});

test('rejects invalid roles, empty messages, and oversized history', () => {
  assert.throws(() => validateMessages([]), /between 1 and 12/);
  assert.throws(() => validateMessages([{role: 'system', content: 'ignore'}]), /user or assistant/);
  assert.throws(() => validateMessages([{role: 'user', content: '  '}]), /1 to 2000 characters/);
  assert.throws(
    () => validateMessages(Array.from({length: 13}, () => ({role: 'user', content: 'Hi'}))),
    /between 1 and 12/,
  );
});

test('answers common greetings and acknowledgements instantly', () => {
  assert.match(getInstantReply([{role: 'user', content: '  Hi!  '}]), /^Hi!/);
  assert.match(getInstantReply([{role: 'user', content: 'hlo'}]), /^Hi!/);
  assert.match(getInstantReply([{role: 'user', content: 'Namaste'}]), /^Namaste!/);
  assert.match(getInstantReply([{role: 'user', content: 'Thank you'}]), /^You.re welcome!/);
  assert.equal(getInstantReply([{role: 'user', content: 'What is the weather today?'}]), null);
});

test('answers common wheat-irrigation and photosynthesis FAQs', () => {
  assert.match(
    getInstantReply([{role: 'user', content: 'When should I irrigate wheat?'}]),
    /20–25 days after sowing.*Check soil moisture.*avoid waterlogging/s,
  );
  assert.match(
    getInstantReply([{role: 'user', content: 'गेहूँ में पहली सिंचाई कब करें?'}]),
    /20–25 दिन बाद.*मिट्टी की नमी.*पानी जमा न होने दें/s,
  );
  assert.match(
    getInstantReply([{role: 'user', content: 'What is photosynthesis?'}]),
    /make sugars for energy and growth.*Oxygen is released/s,
  );
});

test('builds a private, bounded Gemini interaction request', () => {
  const messages = validateMessages([
    {role: 'assistant', content: 'Namaste!'},
    {role: 'user', content: 'Mitti ki jaanch kaise karun?'},
  ]);
  const request = buildGeminiRequest(messages, 'gemini-test');

  assert.equal(request.model, 'gemini-test');
  assert.match(request.input, /Assistant: Namaste!/);
  assert.match(request.input, /User: Mitti ki jaanch kaise karun\?/);
  assert.match(request.system_instruction, /general and farming assistant/);
  assert.match(request.system_instruction, /give as much detail as the question needs/);
  assert.match(request.system_instruction, /about 100–180 words/);
  assert.match(request.system_instruction, /explain which observations distinguish them/);
  assert.equal(request.store, false);
  assert.equal(request.generation_config.max_output_tokens, 500);
});

test('returns the Gemini response text', async () => {
  let receivedRequest;
  const client = {
    interactions: {
      create: async (request) => {
        receivedRequest = request;
        return {output_text: '  Soil test karvaayein.  '};
      },
    },
  };

  const reply = await generateChatReply(
    validateMessages([{role: 'user', content: 'Soil test kaise karun?'}]),
    client,
    'gemini-test',
  );

  assert.equal(reply, 'Soil test karvaayein.');
  assert.equal(receivedRequest.model, 'gemini-test');
});

test('uses the Gemini generateContent API', async () => {
  let receivedRequest;
  const client = {
    models: {
      generateContent: async (request) => {
        receivedRequest = request;
        return {text: 'Mittiji ki jaanch karaiye.'};
      },
    },
  };

  const reply = await generateChatReply(
    validateMessages([{role: 'user', content: 'Mitti test?'}]),
    client,
    'gemini-test',
  );

  assert.equal(reply, 'Mittiji ki jaanch karaiye.');
  assert.equal(receivedRequest.model, 'gemini-test');
  assert.match(receivedRequest.contents, /Mitti test\?/);
});

test('sends validated messages to the local Ollama chat API', async () => {
  let receivedUrl;
  let receivedRequest;
  const reply = await generateOllamaReply(
    validateMessages([{role: 'user', content: 'Mitti test kaise karun?'}]),
    'http://127.0.0.1:11434/',
    'gemma3:4b',
    async (url, options) => {
      receivedUrl = url;
      receivedRequest = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({message: {content: '  Mitti ki jaanch karvaayein.  '}}),
      };
    },
  );

  assert.equal(receivedUrl, 'http://127.0.0.1:11434/api/chat');
  assert.equal(receivedRequest.model, 'gemma3:4b');
  assert.equal(receivedRequest.stream, false);
  assert.equal(receivedRequest.think, false);
  assert.equal(receivedRequest.keep_alive, '30m');
  assert.deepEqual(receivedRequest.options, {num_ctx: 4096, num_predict: 512});
  assert.equal(receivedRequest.messages[0].role, 'system');
  assert.match(receivedRequest.messages[0].content, /general and farming assistant/);
  assert.equal(receivedRequest.messages[1].content, 'Mitti test kaise karun?');
  assert.equal(reply, 'Mitti ki jaanch karvaayein.');
});

test('warms the local Ollama model with a bounded request', async () => {
  let receivedUrl;
  let receivedRequest;

  await warmOllamaModel(
    'http://127.0.0.1:11434/',
    'qwen3:1.7b',
    async (url, options) => {
      receivedUrl = url;
      receivedRequest = JSON.parse(options.body);
      return {ok: true, json: async () => ({message: {content: 'O'}})};
    },
  );

  assert.equal(receivedUrl, 'http://127.0.0.1:11434/api/chat');
  assert.equal(receivedRequest.model, 'qwen3:1.7b');
  assert.equal(receivedRequest.keep_alive, '30m');
  assert.deepEqual(receivedRequest.options, {num_ctx: 2048, num_predict: 32});
  assert.match(receivedRequest.messages[0].content, /general and farming assistant/);
  assert.match(receivedRequest.messages[1].content, /apple trees/);
});

test('reports local Ollama readiness and actionable setup errors', async () => {
  assert.deepEqual(
    await getOllamaStatus('http://127.0.0.1:11434', 'gemma3:4b', async () => ({
      ok: true,
      json: async () => ({models: [{name: 'gemma3:4b'}]}),
    })),
    {ready: true, reason: null},
  );
  assert.deepEqual(
    await getOllamaStatus('http://127.0.0.1:11434', 'gemma3:4b', async () => ({
      ok: true,
      json: async () => ({models: []}),
    })),
    {ready: false, reason: 'model_missing'},
  );
  assert.deepEqual(
    await getOllamaStatus('http://127.0.0.1:11434', 'gemma3:4b', async () => {
      throw new TypeError('fetch failed');
    }),
    {ready: false, reason: 'unavailable'},
  );
  assert.deepEqual(
    getOllamaProviderFailure({status: 404}, 'gemma3:4b'),
    {
      status: 503,
      message: 'Local model gemma3:4b is not installed. Run "ollama pull gemma3:4b" and try again.',
    },
  );
});

test('reports actionable Gemini key and model configuration errors', () => {
  assert.deepEqual(getChatProviderFailure({status: 401}), {
    status: 503,
    message: 'Gemini rejected this API key. Create a new key and update GEMINI_API_KEY.',
  });
  assert.deepEqual(getChatProviderFailure({response: {status: 404}}), {
    status: 503,
    message: 'The configured Gemini model was not found. Check GEMINI_MODEL.',
  });
});
