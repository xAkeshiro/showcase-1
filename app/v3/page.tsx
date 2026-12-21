import { Contact } from './components/Contact';
import { Desk } from './components/Desk';
import { Hero } from './components/Hero';
import { Loader } from './components/Loader';
import { Record } from './components/Record';
import { Route } from './components/Route';
import { Work } from './components/Work';

export default function Page() {
  return (
    <>
      <Loader />
      <Hero />
      <Work />
      <Desk />
      <Route />
      <Record />
      <Contact />
    </>
  );
}
