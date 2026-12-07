import {useEffect, useState} from 'react';
import axios from 'axios';
import './FarmingAssistant.css';

const welcomeMessage = {
  role: 'assistant',
  content: 'Namaste! Main Agrogen assistant hoon. Kheti ya kisi bhi general sawaal mein madad kar sakta hoon. Aap kya poochna chahenge?',
};

export default function FarmingAssistant() {
  const [messages, setMessages] = useState([welcomeMessage]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const [chatStatus, setChatStatus] = useState('Checking…');

  useEffect(() => {
    let active = true;
    let retryTimer;

    async function checkChatStatus() {
      try {
        const {data} = await axios.get('/chat/status');
        if (!active) return;

        if (data.provider === 'ollama') {
          const status = data.ready
            ? 'Local model ready'
            : data.reason === 'model_missing'
              ? 'Model not installed'
              : data.reason === 'warming_up'
                ? 'Warming up local model'
                : 'Ollama not running';
          setChatStatus(status);
          if (!data.ready) {
            retryTimer = setTimeout(checkChatStatus, 5000);
          }
        } else {
          setChatStatus(data.ready ? 'Gemini ready' : 'Needs API key');
        }
      } catch (requestError) {
        if (!active) return;
        console.error('Failed to check chat service status:', requestError.message);
        setChatStatus('Unavailable');
        retryTimer = setTimeout(checkChatStatus, 5000);
      }
    }

    checkChatStatus();

    return () => {
      active = false;
      clearTimeout(retryTimer);
    };
  }, []);

  async function sendMessage(event) {
    event.preventDefault();
    const content = input.trim();
    if (!content || isSending) return;

    const nextMessages = [...messages.slice(-11), {role: 'user', content}];
    setMessages(nextMessages);
    setInput('');
    setError('');
    setIsSending(true);

    try {
      const {data} = await axios.post(
        '/chat',
        {messages: nextMessages},
        {timeout: 95000},
      );
      if (typeof data.reply !== 'string' || !data.reply.trim()) {
        throw new Error('The assistant returned an empty reply.');
      }
      setMessages((current) => [...current, {role: 'assistant', content: data.reply}].slice(-12));
    } catch (requestError) {
      const serverError = requestError.response?.data?.error;
      const errorMessage = requestError.code === 'ECONNABORTED'
        ? 'The assistant took too long to respond. Please try again.'
        : requestError.code === 'ERR_NETWORK'
          ? 'Chat service could not be reached. Check that the API is running, then try again.'
          : requestError.message === 'The assistant returned an empty reply.'
            ? requestError.message
            : 'Assistant se connect nahi ho paaya. Dobara koshish karein.';
      setError(serverError || errorMessage);
    } finally {
      setIsSending(false);
    }
  }

  const chatStatusUnavailable = [
    'Unavailable',
    'Needs API key',
    'Model not installed',
    'Ollama not running',
  ].includes(chatStatus);
  const chatIsStarting = ['Checking…', 'Warming up local model'].includes(chatStatus);

  return (
    <section className="support-page" aria-label="Agrogen AI assistant">
      <div className="support-heading">
        <p className="support-eyebrow">AGROGEN ASSISTANT</p>
        <h1>How can I help?</h1>
        <p>Ask about farming, everyday questions, or anything else.</p>
      </div>
      <div className="chat-card">
        <div className="chat-card-header">
          <div className="chat-avatar" aria-hidden="true">🌱</div>
          <div>
            <h2>Agrogen assistant</h2>
            <p>General help and farming guidance in Hindi, Hinglish, or English</p>
          </div>
          <span className={`chat-status ${chatStatusUnavailable ? 'chat-status-unavailable' : 'chat-status-warning'}`}>
            <span />{chatStatus}
          </span>
        </div>

        <div className="chat-messages" role="log" aria-live="polite" aria-relevant="additions">
          {messages.map((message, index) => (
            <div
              className={`chat-message ${message.role === 'user' ? 'chat-message-user' : 'chat-message-assistant'}`}
              key={`${message.role}-${index}`}
            >
              <p>{message.content}</p>
            </div>
          ))}
        </div>

        {error && <p className="chat-error" role="alert">{error}</p>}

        <form className="chat-form" onSubmit={sendMessage}>
          <label className="visually-hidden" htmlFor="chat-message">Apna sawaal likhein</label>
          <textarea
            id="chat-message"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask anything, e.g. गेहूँ में सिंचाई कब करें?"
            maxLength={2000}
            rows={2}
            disabled={isSending || chatIsStarting}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventEvent?.();
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button type="submit" disabled={isSending || chatIsStarting || !input.trim()}>
            Send
          </button>
        </form>

        <p className="chat-disclaimer">
          Farming advice is general guidance. For pesticide or fertilizer use, follow the product label and consult a local agricultural officer.
        </p>
      </div>
    </section>
  );
}
