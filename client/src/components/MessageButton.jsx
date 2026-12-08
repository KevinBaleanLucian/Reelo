import { useChat } from '../hooks/useChat.js';
import Button from './Button.jsx';
import { ChatIcon } from './Icons.jsx';

export default function MessageButton({ username }) {
  const { openChat } = useChat();

  return (
    <Button
      variant="secondary"
      onClick={(event) => {
        event.currentTarget.focus();
        openChat(username);
      }}
    >
      <ChatIcon size={18} />
      Message
    </Button>
  );
}