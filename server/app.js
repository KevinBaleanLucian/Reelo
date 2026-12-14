import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import genreRoutes from './routes/genreRoutes.js';
import titleRoutes from './routes/titleRoutes.js';
import watchlistRoutes from './routes/watchlistRoutes.js'
import recommendationRoutes from './routes/recommendationRoutes.js';
import userRoutes from './routes/userRoutes.js';
import friendRoutes from './routes/friendRoutes.js'
import chatRoutes from './routes/chatRoutes.js';
import { reviewRouter, titleReviewRouter } from './routes/reviewRoutes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import notificationRoutes from './routes/notificationRoutes.js';
import { apiLimiter } from './middleware/rateLimits.js';
import compression from 'compression';
import helmet from 'helmet';

dotenv.config();

const app=express();
app.set('trust proxy', Number(process.env.TRUST_PROXY ?? 0));
app.use(helmet());
app.use(compression());
app.use(cors({origin:process.env.CLIENT_URL}));
app.use(express.json({limit: '10kb'}));


app.use('/api/health',healthRoutes);
app.use('/api',apiLimiter);
app.use('/api/auth',authRoutes);
app.use('/api/genres',genreRoutes);
app.use('/api/titles/:type/:id/reviews', titleReviewRouter);
app.use('/api/reviews', reviewRouter);
app.use('/api/titles',titleRoutes);
app.use('/api/watchlist',watchlistRoutes);
app.use('/api/recommendations',recommendationRoutes);
app.use('/api/users',userRoutes);
app.use('/api/friends',friendRoutes);
app.use('/api/chat',chatRoutes);
app.use('/api/notifications',notificationRoutes);


if (process.env.SHOW_IP === '1') {
  app.get('/api/ip', (req, res) => {
    res.json({ ip: req.ip, forwardedFor: req.get('x-forwarded-for') ?? null });
  });
}
app.use(notFound);
app.use(errorHandler);


export default app;