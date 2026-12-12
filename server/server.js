import 'dotenv/config';
import { checkEnv } from './config/env.js';
checkEnv();
import app from './app.js';
import pool from './db/pool.js';
import http from 'node:http';
import { initSocket } from './socket/index.js';
import { deleteOldNotifications } from './services/notificationService.js';


const server=http.createServer(app);
initSocket(server);
const PORT=process.env.PORT || 5000;

async function start(){
    try{
        await pool.query('SELECT 1');
        console.log('Database connected');

        server.listen(PORT, () =>{
            console.log(`Server running on http://localhost:${PORT}`);
        });
        const DAY=24*60*60*1000;

        async function cleanNotifications() {
            try {
                const removed=await deleteOldNotifications();
                if(removed > 0) {
                    console.log(`Removed ${removed} old notifications`);
                }

            } catch (error) {
                console.error('Notification cleanup failed: ',error.message);
            }
        }
        cleanNotifications();
        setInterval(cleanNotifications,DAY).unref();
    } catch (err){
        console.error('Could not connect to the database:', err.message);
        process.exit(1);
    }
}

start();