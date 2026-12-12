import { Router } from 'express';
import {authRequired} from '../middleware/authRequired.js';
import { validate, validateRequest } from '../middleware/validate.js';
import * as chat from '../controllers/chatController.js';
import { conversationParams, markReadSchema, messageParams, messagesQuery, sendMessageSchema, usernameParams, } from '../validators/chatValidators.js';
import { messageLimiter } from '../middleware/rateLimits.js';

const router = Router();

router.use(authRequired, (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
});

router.get('/conversations', chat.listConversations);
router.get('/unread', chat.getUnreadCount);

router.get('/with/:username', validateRequest({ params: usernameParams }), chat.getConversationWith);
router.post('/with/:username/messages',messageLimiter,validateRequest({ params: usernameParams }),validate(sendMessageSchema),chat.sendMessage);

router.get(
    '/conversations/:id/messages',
    validateRequest({ params: conversationParams, query: messagesQuery }),
    chat.listMessages
);
router.post(
    '/conversations/:id/read',
    validateRequest({ params: conversationParams }),
    validate(markReadSchema),
    chat.markRead
);

router.delete('/messages/:id', validateRequest({ params: messageParams }), chat.deleteMessage);

export default router;