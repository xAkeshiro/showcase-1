import { Contact } from './components/Contact';
import { Desk } from './components/Desk';
import { Hero } from './components/Hero';
import { Key } from './components/Key';
import { Placket } from './components/Placket';
import { Places } from './components/Places';
import { Record } from './components/Record';
import { Work } from './components/Work';

export default function V4Page() {
  return (
    <>
      <Placket />
      <main id="v4-main" tabIndex={-1}>
        <Hero />
        <Key />
        <Work />
        <Places />
        <Desk />
        <Record />
        <Contact />
      </main>
    </>
  );
}
