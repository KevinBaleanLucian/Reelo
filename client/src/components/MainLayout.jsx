import { Suspense } from 'react';
import { Outlet } from 'react-router';
import ChatBubble from './ChatBubble.jsx';
import ChatWidget from './ChatWidget.jsx';
import Footer from './Footer.jsx';
import Navbar from './Navbar.jsx';
import ScrollToTop from './ScrollToTop.jsx';
import ServerWakingNotice from './ServerWakingNotice.jsx';
import './MainLayout.css';

function MainLayout() {
  return (
    <>
      <ScrollToTop />
      <Navbar />
      <main className="main">
        <Suspense fallback={null}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <ChatWidget />
      <ServerWakingNotice />
      <ChatBubble />
    </>
  );
}

export default MainLayout;