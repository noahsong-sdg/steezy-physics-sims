import './marathon-course.css';
import { setupMarathonCourse } from './marathon-course-ui.js';
import { practiceDestination, tutorialPractice } from './marathon-course.js';

const legacy = document.getElementById('marathon-course');
if (legacy) location.replace(practiceDestination(location.hash.slice(1)));
for (const host of document.querySelectorAll<HTMLElement>('[data-tutorial-practice]')) {
  const topic = tutorialPractice.find((t) => t.path === host.dataset.tutorialPractice);
  if (topic) setupMarathonCourse(host, { ids: topic.ids, embedded: true });
}
