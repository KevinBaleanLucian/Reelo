import { Outlet } from "react-router";
import Navbar from "./Navbar.jsx";
import Footer from "./Footer.jsx";
import ScrollToTop from "./ScrollToTop.jsx";
import ChatBubble from "./ChatBubble.jsx";
import ChatWidget from "./ChatWidget.jsx";
import './MainLayout.css';

function MainLayout() {
    return (
        <>
          <ScrollToTop />
          <Navbar/>
          <main className="main">
            <Outlet />
            <ChatWidget />
            <ChatBubble />
          </main>
          <Footer />
        </>
    );
}

export default MainLayout;