import Navbar from '../components/Navbar';
import Walk from '../components/Walk';
import ProjectIndex from '../components/ProjectIndex';
import ProjectWalls from '../components/ProjectWalls';
import Experience from '../components/Experience';
import About from '../components/About';
import Contact from '../components/Contact';
import Footer from '../components/Footer';
import Chatbot from '../components/Chatbot';
import useMedia from '../hooks/useMedia';

export default function HomePage() {
  const narrow = useMedia('(max-width: 760px)');

  return (
    <>
      <Navbar over />
      <main>
        <Walk />
        {narrow ? <ProjectWalls /> : <ProjectIndex />}
        <Experience />
        <About />
        <Contact />
      </main>
      <Footer />
      <Chatbot />
    </>
  );
}
