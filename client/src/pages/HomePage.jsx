import Navbar from '../components/Navbar';
import Walk from '../components/Walk';
import ProjectIndex from '../components/ProjectIndex';
import Experience from '../components/Experience';
import About from '../components/About';
import Contact from '../components/Contact';
import Footer from '../components/Footer';
import Chatbot from '../components/Chatbot';

export default function HomePage() {
  return (
    <>
      <Navbar over />
      <main>
        <Walk />
        <ProjectIndex />
        <Experience />
        <About />
        <Contact />
      </main>
      <Footer />
      <Chatbot />
    </>
  );
}
