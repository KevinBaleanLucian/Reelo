import 'dotenv/config';
import pool from '../db/pool.js';
import {countUnread,deleteMessage,getConversationWith,listConversations,listMessages,markRead,sendMessage,} from '../services/chatService.js';

const ids = process.argv.slice(2).map(Number);

if (ids.length !== 3 || ids.some((id) => !id)) {
  console.log('Usage: node scripts/tryChat.js ID_A ID_B ID_C');
  process.exit(1);
}

const [a, b, c] = ids;

async function tryStep(label, work) {
  try {
    console.log(label, await work());
  } catch (error) {
    console.log(label, 'ERROR', error.status, error.message);
  }
}

async function clean() {
  await pool.query(
    `DELETE FROM conversations WHERE id IN (
       SELECT conversation_id FROM conversation_participants WHERE user_id = ANY($1::int[])
     )`,
    [ids]
  );
  await pool.query(
    'DELETE FROM friendships WHERE requester_id = ANY($1::int[]) OR receiver_id = ANY($1::int[])',
    [ids]
  );
}

try {
  const users = await pool.query('SELECT id, username FROM users WHERE id = ANY($1::int[])', [ids]);
  const name = Object.fromEntries(users.rows.map((row) => [row.id, row.username]));

  await clean();
  await pool.query(
    `INSERT INTO friendships (requester_id, receiver_id, status) VALUES ($1, $2, 'accepted')`,
    [a, b]
  );

  await tryStep('1. A writes to C (not friends):', () => sendMessage(a, name[c], 'Hi C'));
  await tryStep('2. A writes to self:', () => sendMessage(a, name[a], 'Hi me'));
  await tryStep('3. A writes to unknown:', () => sendMessage(a, 'nobody.at.all', 'Hi'));
  await tryStep('4. Before any message:', () => getConversationWith(a, name[b]));

  const first = await sendMessage(a, name[b], 'Hi B!');
  console.log('5. A writes to B:', first.message, first.participantIds);

  const reply = await sendMessage(b, name[a], 'Hey A');
  console.log('6. Same conversation:', reply.message.conversationId === first.message.conversationId);

  const conversationId = first.message.conversationId;
  for (let i = 1; i <= 32; i += 1) await sendMessage(a, name[b], `Message ${i}`);

  await tryStep('7. Unread for B:', () => countUnread(b));
  await tryStep('8. B conversations:', async () => {
    const list = await listConversations(b);
    return list.map((x) => ({ with: x.with.username, last: x.lastMessage.body, unread: x.unread, canMessage: x.canMessage }));
  });

  const page1 = await listMessages(b, conversationId);
  console.log('9. Latest page:', page1.messages.length, page1.hasMore, page1.messages.at(0).body, '…', page1.messages.at(-1).body);

  const page2 = await listMessages(b, conversationId, { before: page1.messages[0].id });
  console.log('10. Older page:', page2.messages.length, page2.hasMore, page2.messages.map((m) => m.body).join(' | '));

  await tryStep('11. C reads the conversation:', () => listMessages(c, conversationId));

  const lastId = page1.messages.at(-1).id;
  await tryStep('12. B marks as read:', async () => (await markRead(b, conversationId, lastId)).changed);
  await tryStep('13. Marking an older one:', async () => (await markRead(b, conversationId, page2.messages[0].id)).changed);
  await tryStep('14. Unread for B now:', () => countUnread(b));
  await tryStep('15. A sees B read up to:', async () => (await getConversationWith(a, name[b])).theirLastReadId === lastId);

  await tryStep('16. B deletes A’s message:', () => deleteMessage(b, lastId));
  await tryStep('17. A deletes own message:', async () => (await deleteMessage(a, lastId)).participantIds.length);
  await tryStep('18. A deletes it again:', async () => (await deleteMessage(a, lastId)).participantIds.length);
  await tryStep('19. Deleted message:', async () => {
    const { messages } = await listMessages(b, conversationId);
    const m = messages.at(-1);
    return { body: m.body, deleted: m.deleted };
  });
  await tryStep('20. Unknown message:', () => deleteMessage(a, 999999999));

  await pool.query(
    'DELETE FROM friendships WHERE (requester_id = $1 AND receiver_id = $2) OR (requester_id = $2 AND receiver_id = $1)',
    [a, b]
  );
  await tryStep('21. After unfriending, A writes:', () => sendMessage(a, name[b], 'Still there?'));
  await tryStep('22. Conversation still listed:', async () => {
    const list = await listConversations(a);
    return list.map((x) => ({ with: x.with.username, canMessage: x.canMessage }));
  });

  await clean();
} finally {
  await pool.end();
}