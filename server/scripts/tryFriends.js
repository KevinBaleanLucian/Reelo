import 'dotenv/config';
import pool from '../db/pool.js';
import {
  acceptRequest,
  declineRequest,
  getRelationStatus,
  listFriends,
  listRequests,
  removeRelation,
  sendRequest,
} from '../services/friendService.js';

const ids = process.argv.slice(2).map(Number);

if (ids.length !== 3 || ids.some((id) => !id)) {
  console.log('Usage: node scripts/tryFriends.js ID_A ID_B ID_C');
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

try {
  const users = await pool.query('SELECT id, username FROM users WHERE id = ANY($1::int[])', [ids]);
  const name = Object.fromEntries(users.rows.map((row) => [row.id, row.username]));

  await pool.query(
    'DELETE FROM friendships WHERE requester_id = ANY($1::int[]) OR receiver_id = ANY($1::int[])',
    [ids]
  );

  await tryStep('1. A sends to B:', () => sendRequest(a, name[b]));
  await tryStep('2. A sends again:', () => sendRequest(a, name[b]));
  await tryStep('3. A sees B as:', () => getRelationStatus(a, b));
  await tryStep('4. B sees A as:', () => getRelationStatus(b, a));
  await tryStep('5. B requests:', async () => {
    const r = await listRequests(b);
    return { incoming: r.incoming.map((x) => x.username), outgoing: r.outgoing.map((x) => x.username) };
  });
  await tryStep('6. A accepts own request:', () => acceptRequest(a, name[b]));
  await tryStep('7. B accepts:', () => acceptRequest(b, name[a]));
  await tryStep('8. Both see:', async () => [await getRelationStatus(a, b), await getRelationStatus(b, a)]);
  await tryStep('9. A friends:', async () => (await listFriends(name[a])).results.map((x) => x.username));

  await tryStep('10. C sends to A:', () => sendRequest(c, name[a]));
  await tryStep('11. A sends to C (mutual):', () => sendRequest(a, name[c]));
  await tryStep('12. A friends count:', async () => (await listFriends(name[a])).totalResults);

  await tryStep('13. B removes A:', () => removeRelation(b, name[a]));
  await tryStep('14. A sees B as:', () => getRelationStatus(a, b));

  await tryStep('15. B sends to A:', () => sendRequest(b, name[a]));
  await tryStep('16. A declines:', () => declineRequest(a, name[b]));
  await tryStep('17. B sees A as:', () => getRelationStatus(b, a));
  await tryStep('18. B sends again right away:', () => sendRequest(b, name[a]));
  await tryStep('19. A sends to B after declining:', () => sendRequest(a, name[b]));
  await tryStep('20. B sees A as:', () => getRelationStatus(b, a));

  await tryStep('21. A cancels:', () => removeRelation(a, name[b]));
  await tryStep('22. A adds self:', () => sendRequest(a, name[a]));
  await tryStep('23. Unknown user:', () => sendRequest(a, 'nobody.at.all'));
  await tryStep('24. Decline with no request:', () => declineRequest(a, name[b]));

  await pool.query(
    'DELETE FROM friendships WHERE requester_id = ANY($1::int[]) OR receiver_id = ANY($1::int[])',
    [ids]
  );
} finally {
  await pool.end();
}