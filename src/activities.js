// Things to do: a daily to-do list (action items with Husky Points) and the lecture quiz game.
// Lectures: walk up to a lecture hall and press E to sit in on a class. The professor sets up the topic, then five timed
// multiple-choice questions; faster correct answers score more. Each lecture is graded and folded into the player's GPA.
// The to-do list is rolled fresh each real day from a date seed and listens for game events (emit).
import { PASSPORT } from './places.js';
import { MiniGames, FETCH_GOAL } from './minigames.js';
import { Achievements } from './achievements.js';
import { isWeekend } from './shared.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- courses: [question, [choices], index of correct choice] ----------
export const COURSES = [
  { code: 'CSE 142', title: 'Computer Programming I', hall: 'Kane Hall', prof: 'Prof. Ndiaye', intro: 'Today: expressions, loops and strings in Java. Laptops open, phones away.', qs: [
    ['In Java, what does 5 / 2 evaluate to?', ['2', '2.5', '3', '2.0'], 0],
    ['What does "5" + 2 + 3 evaluate to?', ['"523"', '10', '"55"', '"5 5"'], 0],
    ['What is 10 % 3?', ['1', '3', '0', '3.33'], 0],
    ['How many times does for (int i = 0; i < 4; i++) run?', ['4', '3', '5', 'Forever'], 0],
    ['Which keyword lets you call a method without creating an object?', ['static', 'void', 'final', 'new'], 0],
    ['What is the index of the first element of a Java array?', ['0', '1', '-1', 'It depends'], 0],
    ['Which type holds true or false?', ['boolean', 'int', 'String', 'char'], 0],
    ['What does "Husky".length() return?', ['5', '4', '6', 'An error'], 0],
    ['What is !(true && false)?', ['true', 'false', 'An error', 'null'], 0],
  ] },
  { code: 'PSYCH 101', title: 'Introduction to Psychology', hall: 'Kane Hall', prof: 'Dr. Castellanos', intro: 'Today: learning, memory and the brain. Yes, this will be on the midterm.', qs: [
    ['Pavlov\'s salivating dogs are the classic example of…', ['Classical conditioning', 'Operant conditioning', 'Observational learning', 'Habituation'], 0],
    ['Which part of a neuron receives incoming signals?', ['Dendrites', 'Axon terminals', 'Myelin sheath', 'Synaptic vesicles'], 0],
    ['What sits at the base of Maslow\'s hierarchy of needs?', ['Physiological needs', 'Safety', 'Esteem', 'Self-actualization'], 0],
    ['The bystander effect says that with more people around, any one person is…', ['Less likely to help', 'More likely to help', 'Equally likely to help', 'Likely to call a friend'], 0],
    ['Which brain structure is key to forming new long-term memories?', ['Hippocampus', 'Cerebellum', 'Medulla', 'Occipital lobe'], 0],
    ['Operant conditioning is most associated with…', ['B. F. Skinner', 'Sigmund Freud', 'Ivan Pavlov', 'Jean Piaget'], 0],
    ['Jean Piaget is best known for studying…', ['Cognitive development in children', 'Dream interpretation', 'Obedience to authority', 'Personality types'], 0],
    ['Roughly how many items does short-term memory hold, per George Miller?', ['7 ± 2', '3 ± 1', '12 ± 4', '20 ± 5'], 0],
  ] },
  { code: 'ECON 200', title: 'Introduction to Microeconomics', hall: 'Savery Hall', prof: 'Prof. Lindqvist', intro: 'Today: supply, demand and why your textbook costs that much.', qs: [
    ['By the law of demand, when the price of a good rises, quantity demanded…', ['Falls', 'Rises', 'Stays the same', 'Doubles'], 0],
    ['Opportunity cost is…', ['The value of the next-best alternative given up', 'The sticker price', 'Money already spent', 'Total cost divided by output'], 0],
    ['A binding price ceiling set below equilibrium causes…', ['A shortage', 'A surplus', 'No change', 'Higher prices'], 0],
    ['Marginal cost is the cost of…', ['Producing one more unit', 'The average unit', 'Fixed inputs only', 'Advertising'], 0],
    ['A market with a single seller is a…', ['Monopoly', 'Oligopoly', 'Perfect competition', 'Monopsony'], 0],
    ['Sunk costs should be…', ['Ignored when making future decisions', 'Recovered before quitting', 'Doubled', 'Added to marginal cost'], 0],
    ['Supply increases while demand stays the same. The equilibrium price…', ['Falls', 'Rises', 'Stays the same', 'Can\'t be known'], 0],
    ['If demand is perfectly inelastic, quantity demanded…', ['Doesn\'t change when price changes', 'Drops to zero', 'Rises with price', 'Is infinite'], 0],
  ] },
  { code: 'BIOL 180', title: 'Introductory Biology', hall: 'Hitchcock Hall', prof: 'Dr. Okafor', intro: 'Today: cells, DNA and evolution. Lab sections start next week.', qs: [
    ['Which organelle makes most of a cell\'s ATP?', ['Mitochondrion', 'Ribosome', 'Golgi apparatus', 'Nucleus'], 0],
    ['In DNA, adenine pairs with…', ['Thymine', 'Cytosine', 'Guanine', 'Uracil'], 0],
    ['Proteins are assembled at the…', ['Ribosomes', 'Lysosomes', 'Vacuoles', 'Centrioles'], 0],
    ['Photosynthesis produces…', ['Glucose and oxygen', 'Carbon dioxide and water', 'ATP only', 'Nitrogen'], 0],
    ['Mitosis produces…', ['Two genetically identical cells', 'Four haploid cells', 'One larger cell', 'Gametes'], 0],
    ['Who proposed evolution by natural selection, alongside Alfred Russel Wallace?', ['Charles Darwin', 'Gregor Mendel', 'Jean-Baptiste Lamarck', 'James Watson'], 0],
    ['RNA uses which base in place of thymine?', ['Uracil', 'Adenine', 'Cytosine', 'Guanine'], 0],
    ['How many chromosomes are in a typical human body cell?', ['46', '23', '44', '48'], 0],
  ] },
  { code: 'ASTR 101', title: 'Astronomy', hall: 'Physics/Astronomy Auditorium', prof: 'Dr. Haverford', intro: 'Tonight\'s sky, minus the Seattle clouds. Today: the solar system and light.', qs: [
    ['What is the closest star to Earth?', ['The Sun', 'Proxima Centauri', 'Sirius', 'Polaris'], 0],
    ['Which is the largest planet in our solar system?', ['Jupiter', 'Saturn', 'Neptune', 'Earth'], 0],
    ['About how long does sunlight take to reach Earth?', ['About 8 minutes', 'About 8 seconds', 'About 8 hours', 'About a day'], 0],
    ['A light-year is a unit of…', ['Distance', 'Time', 'Brightness', 'Speed'], 0],
    ['What mainly causes Earth\'s seasons?', ['The tilt of Earth\'s axis', 'Earth\'s distance from the Sun', 'The Moon', 'Solar flares'], 0],
    ['The Moon\'s phases happen because…', ['We see different amounts of its sunlit half', 'Earth\'s shadow covers it', 'Clouds block it', 'It changes shape'], 0],
    ['Which planet is famous for its bright ring system?', ['Saturn', 'Mars', 'Venus', 'Mercury'], 0],
    ['What is the name of our galaxy?', ['The Milky Way', 'Andromeda', 'Triangulum', 'The Sombrero'], 0],
  ] },
  { code: 'MATH 124', title: 'Calculus I', hall: 'Padelford Hall', prof: 'Prof. Szabo', intro: 'Today: derivatives. Quiz sections meet Thursday.', qs: [
    ['What is the derivative of x²?', ['2x', 'x', 'x²/2', '2'], 0],
    ['What is the derivative of sin x?', ['cos x', '−cos x', '−sin x', 'tan x'], 0],
    ['What is the derivative of a constant?', ['0', '1', 'The constant', 'Undefined'], 0],
    ['What is the limit of sin(x)/x as x → 0?', ['1', '0', '∞', 'It doesn\'t exist'], 0],
    ['What is the derivative of eˣ?', ['eˣ', 'x·eˣ⁻¹', 'ln x', '1'], 0],
    ['What is the derivative of ln x (x > 0)?', ['1/x', 'ln x', 'x', 'eˣ'], 0],
    ['What is the derivative of 3x + 7?', ['3', '7', '3x', '10'], 0],
    ['The derivative at a point gives the slope of the…', ['Tangent line', 'Secant through the origin', 'Normal line', 'x-axis'], 0],
  ] },
  { code: 'HUSKY 101', title: 'UW History & Traditions', hall: 'Denny Hall', prof: 'Prof. Marchetti', intro: 'Welcome to campus! Today: the stories behind the places you walk past every day.', qs: [
    ['Which building, finished in 1895, is the oldest on the current campus?', ['Denny Hall', 'Suzzallo Library', 'Gerberding Hall', 'Kane Hall'], 0],
    ['What is Red Square\'s official name?', ['Central Plaza', 'Brick Commons', 'Meany Square', 'Liberty Plaza'], 0],
    ['Drumheller Fountain\'s nickname is…', ['Frosh Pond', 'Husky Pool', 'The Geyser', 'Duck Lake'], 0],
    ['Rainier Vista was laid out for which event?', ['The 1909 Alaska-Yukon-Pacific Exposition', 'The 1962 World\'s Fair', 'The 1990 Goodwill Games', 'The first Apple Cup'], 0],
    ['Where did the Quad\'s Yoshino cherry trees come from in 1962?', ['The Washington Park Arboretum', 'Japan, by ship that year', 'Volunteer Park', 'A Tacoma nursery'], 0],
    ['The four Sylvan Grove columns spell out LIFE: Loyalty, Industry, Faith and…', ['Efficiency', 'Excellence', 'Equality', 'Endurance'], 0],
    ['What do students call Suzzallo\'s Graduate Reading Room?', ['The Harry Potter room', 'The Cathedral', 'The Quiet Hall', 'The Stacks'], 0],
    ['What is the name of UW\'s live husky mascot?', ['Dubs', 'Harry', 'Spike', 'Sundodger'], 0],
  ] },
  { code: 'CHEM 142', title: 'General Chemistry', hall: 'Bagley Hall', prof: 'Dr. Feldmann', intro: 'Today: atoms, moles and reactions. Goggles on in lab, please.', qs: [
    ['What is the chemical formula for water?', ['H₂O', 'H₂O₂', 'HO₂', 'CO₂'], 0],
    ['What is the atomic number of carbon?', ['6', '12', '8', '14'], 0],
    ['Avogadro\'s number is about…', ['6.022 × 10²³', '3.0 × 10⁸', '9.81', '1.6 × 10⁻¹⁹'], 0],
    ['A solution with a pH of 3 is…', ['Acidic', 'Basic', 'Neutral', 'Pure water'], 0],
    ['What charge does an electron carry?', ['Negative', 'Positive', 'No charge', 'It depends on the atom'], 0],
    ['Which of these is a noble gas?', ['Neon', 'Nitrogen', 'Sodium', 'Chlorine'], 0],
    ['In 2H₂ + O₂ → 2H₂O, how many moles of water form from 2 moles of H₂ (with enough O₂)?', ['2', '1', '4', '3'], 0],
    ['Table salt is…', ['Sodium chloride', 'Potassium chloride', 'Calcium carbonate', 'Sodium bicarbonate'], 0],
    ['In an ionic bond, electrons are…', ['Transferred from one atom to another', 'Shared equally', 'Destroyed', 'Turned into protons'], 0],
  ] },
  { code: 'CSE 143', title: 'Computer Programming II', hall: 'Bill & Melinda Gates Center', prof: 'Prof. Raman', intro: 'Today: stacks, queues, recursion and Big-O. Section is where the magic happens.', qs: [
    ['Which data structure is last-in, first-out (LIFO)?', ['Stack', 'Queue', 'Set', 'Map'], 0],
    ['Which data structure is first-in, first-out (FIFO)?', ['Queue', 'Stack', 'Set', 'Binary tree'], 0],
    ['Binary search on a sorted array of n elements takes…', ['O(log n)', 'O(n)', 'O(n²)', 'O(n log n)'], 0],
    ['Every correct recursive method needs a…', ['Base case', 'Static field', 'For loop', 'Return type of int'], 0],
    ['What does size() return for a new, empty ArrayList?', ['0', '1', 'null', '-1'], 0],
    ['Which Java collection type does not allow duplicate elements?', ['Set', 'List', 'Queue', 'Stack'], 0],
    ['On average, looking up a key in a HashMap takes…', ['O(1)', 'O(n)', 'O(n²)', 'O(n log n)'], 0],
    ['In a binary search tree, values in a node\'s left subtree are…', ['Smaller than the node', 'Larger than the node', 'Equal to the node', 'In random order'], 0],
    ['Each node in a singly linked list stores its data and…', ['A reference to the next node', 'Its index', 'The list\'s size', 'A copy of the whole list'], 0],
  ] },
  { code: 'CSE 311', title: 'Foundations of Computing I', hall: 'Paul G. Allen Center', prof: 'Prof. Whitfield', intro: 'Today: logic, proofs and sets. Every claim needs a reason.', qs: [
    ['The implication p → q is false only when…', ['p is true and q is false', 'p is false and q is true', 'Both are false', 'Both are true'], 0],
    ['What is the contrapositive of p → q?', ['¬q → ¬p', 'q → p', '¬p → ¬q', 'p ∧ ¬q'], 0],
    ['By De Morgan\'s law, ¬(p ∧ q) is equivalent to…', ['¬p ∨ ¬q', '¬p ∧ ¬q', 'p ∨ q', 'p ∧ q'], 0],
    ['How many rows does a truth table with 3 variables have?', ['8', '6', '3', '9'], 0],
    ['A proof with a base case and an inductive step uses…', ['Mathematical induction', 'Proof by contradiction', 'Counterexample', 'Proof by cases'], 0],
    ['How many subsets does a set with 4 elements have?', ['16', '8', '4', '24'], 0],
    ['What is 17 mod 5?', ['2', '3', '5', '12'], 0],
    ['The negation of ∀x P(x) is…', ['∃x ¬P(x)', '∀x ¬P(x)', '∃x P(x)', '¬∃x ¬P(x)'], 0],
    ['The empty set is a subset of…', ['Every set', 'Only itself', 'No set', 'Only infinite sets'], 0],
  ] },
  { code: 'HSTAA 101', title: 'Survey of American History', hall: 'Smith Hall', prof: 'Dr. Abernathy', intro: 'Today: from the Revolution to the twentieth century, with a stop in Washington State.', qs: [
    ['In what year was the Declaration of Independence adopted?', ['1776', '1787', '1789', '1812'], 0],
    ['Who was the first President of the United States?', ['George Washington', 'John Adams', 'Thomas Jefferson', 'Benjamin Franklin'], 0],
    ['The first ten amendments to the U.S. Constitution are called…', ['The Bill of Rights', 'The Articles of Confederation', 'The Federalist Papers', 'The Emancipation Proclamation'], 0],
    ['Which president issued the Emancipation Proclamation?', ['Abraham Lincoln', 'Andrew Johnson', 'Ulysses S. Grant', 'James Buchanan'], 0],
    ['The United States made the Louisiana Purchase in 1803 from…', ['France', 'Spain', 'Britain', 'Mexico'], 0],
    ['Lewis and Clark\'s expedition reached which ocean?', ['The Pacific', 'The Atlantic', 'The Arctic', 'The Indian'], 0],
    ['In what year did Washington become a state?', ['1889', '1859', '1912', '1848'], 0],
    ['The 19th Amendment (1920) guaranteed…', ['Women\'s right to vote', 'The abolition of slavery', 'Prohibition of alcohol', 'A federal income tax'], 0],
    ['The stock market crash that began the Great Depression happened in…', ['1929', '1919', '1939', '1907'], 0],
  ] },
  { code: 'A A 101', title: 'Air and Space Vehicles', hall: 'Guggenheim Hall', prof: 'Prof. Tanaka', intro: 'Today: how things fly, from the Wright Flyer to the Moon.', qs: [
    ['The four forces on an airplane in flight are lift, weight, thrust and…', ['Drag', 'Torque', 'Momentum', 'Buoyancy'], 0],
    ['In what year did the Wright brothers make their first powered flight?', ['1903', '1883', '1914', '1927'], 0],
    ['Where did the Wright brothers make that first flight?', ['Kitty Hawk, North Carolina', 'Dayton, Ohio', 'Seattle, Washington', 'Paris, France'], 0],
    ['Which part of an airplane produces most of its lift?', ['The wings', 'The rudder', 'The landing gear', 'The cockpit'], 0],
    ['Flying at Mach 1 means flying at…', ['The speed of sound', 'The speed of light', '1,000 km/h exactly', 'Twice the speed of sound'], 0],
    ['Who was the first person to walk on the Moon?', ['Neil Armstrong', 'Buzz Aldrin', 'Yuri Gagarin', 'John Glenn'], 0],
    ['An airplane\'s ailerons mainly control…', ['Roll', 'Yaw', 'Engine thrust', 'Landing gear'], 0],
    ['An airplane\'s rudder mainly controls…', ['Yaw', 'Roll', 'Engine thrust', 'Cabin pressure'], 0],
    ['A rocket pushes exhaust backward and is pushed forward. Which of Newton\'s laws is that?', ['The third law', 'The first law', 'The law of universal gravitation', 'The law of cooling'], 0],
  ] },
  { code: 'INFO 200', title: 'Intellectual Foundations of Informatics', hall: 'Mary Gates Hall', prof: 'Dr. Mbeki', intro: 'Today: information, people and technology. And how not to get phished.', qs: [
    ['How many bits are in a byte?', ['8', '4', '16', '10'], 0],
    ['What does URL stand for?', ['Uniform Resource Locator', 'Universal Routing Link', 'Unified Resource List', 'User Request Line'], 0],
    ['HTML is mainly used to…', ['Structure the content of web pages', 'Run databases', 'Encrypt passwords', 'Compress images'], 0],
    ['Metadata is…', ['Data about data', 'Deleted data', 'Encrypted data', 'Very large data'], 0],
    ['"Phishing" means…', ['Tricking people into giving up information with fake messages', 'A fast type of internet connection', 'A search ranking algorithm', 'Backing up files to the cloud'], 0],
    ['In a relational database, data is stored in…', ['Tables', 'Slides', 'Folders of images', 'Chat threads'], 0],
    ['What does HTTPS add to HTTP?', ['Encryption', 'Faster downloads', 'Video support', 'Email'], 0],
    ['A search for cats AND dogs returns results containing…', ['Both words', 'Either word', 'Neither word', 'Only the first word'], 0],
    ['Which makes the strongest password habit?', ['A long, unique password for each site', 'One short password everywhere', 'Your pet\'s name', 'Your birthday'], 0],
  ] },
  { code: 'ESS 101', title: 'Introduction to Geology', hall: 'Johnson Hall', prof: 'Dr. Halvorsen', intro: 'Today: rocks, plates and the volcano on the horizon.', qs: [
    ['Rock that forms when magma or lava cools is…', ['Igneous', 'Sedimentary', 'Metamorphic', 'Fossilized'], 0],
    ['Rock changed by heat and pressure without melting is…', ['Metamorphic', 'Igneous', 'Sedimentary', 'Volcanic glass'], 0],
    ['Mount Rainier is a…', ['Stratovolcano', 'Shield volcano', 'Cinder cone', 'Mesa'], 0],
    ['Where two plates slide past each other is a…', ['Transform boundary', 'Divergent boundary', 'Convergent boundary', 'Hot spot'], 0],
    ['The Juan de Fuca plate sinks beneath North America at the…', ['Cascadia subduction zone', 'San Andreas Fault', 'Mid-Atlantic Ridge', 'Yellowstone hot spot'], 0],
    ['What is Earth\'s outermost solid layer called?', ['The crust', 'The mantle', 'The outer core', 'The inner core'], 0],
    ['Which mineral is hardest on the Mohs scale?', ['Diamond', 'Quartz', 'Talc', 'Gypsum'], 0],
    ['About how old is Earth?', ['4.5 billion years', '6,000 years', '450 million years', '45 billion years'], 0],
    ['The deep troughs of Puget Sound were carved mainly by…', ['Glaciers', 'A meteor impact', 'Wind', 'Volcanic eruptions'], 0],
  ] },
  { code: 'ART H 201', title: 'Survey of Western Art', hall: 'Art Building', prof: 'Prof. Delacroix-Hale', intro: 'Lights down, slides up. Today: from the Parthenon to Picasso.', qs: [
    ['Who painted the Mona Lisa?', ['Leonardo da Vinci', 'Michelangelo', 'Raphael', 'Botticelli'], 0],
    ['Who painted the ceiling of the Sistine Chapel?', ['Michelangelo', 'Leonardo da Vinci', 'Raphael', 'Caravaggio'], 0],
    ['The Parthenon in Athens was dedicated to…', ['Athena', 'Zeus', 'Apollo', 'Poseidon'], 0],
    ['Fresco is painting on…', ['Wet plaster', 'Canvas', 'Wood panels', 'Glass'], 0],
    ['Who painted The Starry Night?', ['Vincent van Gogh', 'Claude Monet', 'Paul Cézanne', 'Paul Gauguin'], 0],
    ['Impressionism began in which country?', ['France', 'Italy', 'Spain', 'Germany'], 0],
    ['Pablo Picasso and Georges Braque developed…', ['Cubism', 'Surrealism', 'Impressionism', 'Pop Art'], 0],
    ['Who painted Girl with a Pearl Earring?', ['Johannes Vermeer', 'Rembrandt', 'Peter Paul Rubens', 'Jan van Eyck'], 0],
    ['Which classical column order has the plainest capitals?', ['Doric', 'Ionic', 'Corinthian', 'Composite'], 0],
  ] },
  { code: 'ENGL 225', title: 'Shakespeare', hall: 'Padelford Hall', prof: 'Dr. Ashcombe', intro: 'All the world\'s a stage, and this lecture hall is part of it. Today: the plays.', qs: [
    ['"To be, or not to be" is spoken in…', ['Hamlet', 'Macbeth', 'King Lear', 'Othello'], 0],
    ['Romeo and Juliet is set in…', ['Verona', 'Venice', 'Rome', 'Athens'], 0],
    ['Which play opens with three witches?', ['Macbeth', 'Hamlet', 'The Tempest', 'Twelfth Night'], 0],
    ['Iago is the villain of…', ['Othello', 'Hamlet', 'Much Ado About Nothing', 'Julius Caesar'], 0],
    ['Prospero is the central character of…', ['The Tempest', 'King Lear', 'Macbeth', 'Richard III'], 0],
    ['"Et tu, Brute?" comes from…', ['Julius Caesar', 'Antony and Cleopatra', 'Coriolanus', 'Titus Andronicus'], 0],
    ['How many lines are in a Shakespearean sonnet?', ['14', '12', '10', '16'], 0],
    ['Shakespeare wrote most of his verse in iambic…', ['Pentameter', 'Tetrameter', 'Hexameter', 'Trimeter'], 0],
    ['Shakespeare\'s company performed at which London theatre?', ['The Globe', 'The Old Vic', 'The Palladium', 'The Lyceum'], 0],
  ] },
  { code: 'MUSIC 120', title: 'Survey of Music', hall: 'Music Building', prof: 'Prof. Ortega', intro: 'Today: listening like a musician, from Bach to Seattle\'s own.', qs: [
    ['How many lines are on a musical staff?', ['5', '4', '6', '7'], 0],
    ['How many keys does a standard piano have?', ['88', '76', '96', '64'], 0],
    ['Tempo describes a piece\'s…', ['Speed', 'Loudness', 'Key', 'Instruments'], 0],
    ['The marking "forte" means play…', ['Loudly', 'Softly', 'Slowly', 'Smoothly'], 0],
    ['In 4/4 time, a quarter note gets how many beats?', ['1', '2', '4', '½'], 0],
    ['The trumpet belongs to which instrument family?', ['Brass', 'Woodwind', 'Strings', 'Percussion'], 0],
    ['Who composed The Magic Flute?', ['Wolfgang Amadeus Mozart', 'Ludwig van Beethoven', 'Johann Sebastian Bach', 'Giuseppe Verdi'], 0],
    ['Johann Sebastian Bach belongs to which era?', ['Baroque', 'Romantic', 'Classical', 'Modern'], 0],
    ['Which Seattle-born guitarist recorded "Purple Haze"?', ['Jimi Hendrix', 'Kurt Cobain', 'Chris Cornell', 'Eddie Vedder'], 0],
  ] },
  { code: 'PHYS 121', title: 'Mechanics', hall: 'Physics/Astronomy Auditorium', prof: 'Dr. Kowalczyk', intro: 'Today: forces, motion and energy. Watch the pendulum. Don\'t flinch.', qs: [
    ['Newton\'s second law says that…', ['F = ma', 'E = mc²', 'V = IR', 'PV = nRT'], 0],
    ['The SI unit of force is the…', ['Newton', 'Joule', 'Watt', 'Pascal'], 0],
    ['The SI unit of energy is the…', ['Joule', 'Newton', 'Watt', 'Ampere'], 0],
    ['Near Earth\'s surface, gravity accelerates falling objects at about…', ['9.8 m/s²', '1.6 m/s²', '98 m/s²', '3.0 × 10⁸ m/s²'], 0],
    ['Ignoring air resistance, a heavy ball and a light ball dropped together…', ['Land at the same time', 'The heavy one lands first', 'The light one lands first', 'Neither ever lands'], 0],
    ['Kinetic energy equals…', ['½mv²', 'mgh', 'mv', 'ma'], 0],
    ['Momentum equals…', ['Mass × velocity', 'Mass × acceleration', 'Force × distance', 'Force ÷ area'], 0],
    ['Velocity differs from speed because velocity also has a…', ['Direction', 'Mass', 'Temperature', 'Color'], 0],
    ['An object keeps moving at constant velocity unless a net force acts on it. This is Newton\'s…', ['First law', 'Second law', 'Third law', 'Law of gravitation'], 0],
  ] },
];

const CLASSMATES = ['Maya', 'Jun', 'Priya', 'Kai', 'Sofia', 'Omar', 'Hana', 'Diego', 'Zoe', 'Arjun', 'Nora', 'Theo', 'Ivy', 'Malik', 'Yuna', 'Ravi'];
const Q_TIME = 15, PER_LECTURE = 5;
const GRADE = [0.0, 1.0, 2.0, 2.8, 3.5, 4.0]; // by number correct out of 5

// ---------- daily to-do ----------
const VISITS = ['Drumheller Fountain', 'The Quad', 'Suzzallo Library', 'Sylvan Grove', 'The Ave', 'Burke Museum', 'Husky Stadium', 'Montlake Cut', 'Rainier Vista', 'Denny Hall', 'The HUB', 'Gates Center', 'Odegaard Library', 'Henry Art Gallery', 'University Village', 'Greek Row'];
const VISIT_TEXT = { 'Drumheller Fountain': 'Say hi to the ducks at Drumheller Fountain', 'The Quad': 'Walk under the cherry trees in the Quad', 'Suzzallo Library': 'Study in the Suzzallo reading room', 'Sylvan Grove': 'Visit the four columns at Sylvan Grove', 'The Ave': 'Grab a bite on the Ave', 'Burke Museum': 'Check out the Burke Museum', 'Husky Stadium': 'Walk down to Husky Stadium', 'Montlake Cut': 'Watch the boats at the Montlake Cut', 'Rainier Vista': 'Look for Mount Rainier from Rainier Vista', 'Denny Hall': 'Find the oldest building on campus', 'The HUB': 'Grab lunch at the HUB', 'Gates Center': 'Visit the Allen School at the Gates Center', 'Odegaard Library': 'Lock in at Odegaard', 'Henry Art Gallery': 'See a show at the Henry', 'University Village': 'Go shopping at U Village', 'Greek Row': 'Stroll down Greek Row' };
const EXTRAS = [
  { k: 'pet', n: 3, text: 'Pet Dubs 3 times' },
  { k: 'ball', n: 5, text: 'Throw the ball for Dubs 5 times' },
  { k: 'talk', n: 3, text: 'Chat with 3 people' },
  { k: 'ace', n: 1, text: 'Score 4/5 or better in a lecture' },
  { k: 'lecture', n: 2, text: 'Sit in on 2 lectures' },
  { k: 'stamp', n: 2, text: 'Collect 2 new passport stamps' },
];
// one mini-game challenge per day (see minigames.js)
const GAME_TASKS = [
  { k: 'bell', n: 1, text: 'Beat the bell to a lecture' },
  { k: 'fetch', n: 1, text: `Get ${FETCH_GOAL} fetches from Dubs in a minute` },
  { k: 'coffee', n: 1, text: 'Deliver a hot coffee from the Ave' },
  { k: 'hunt', n: 1, text: 'Solve a campus scavenger hunt' },
  { k: 'walk', n: 1, text: 'Take Dubs for a walk to the Quad' },
];
// weekend wording for lecture tasks (the halls run review sessions on Saturday and Sunday)
const WEEKEND_TEXT = { ace: 'Score 4/5 or better in a review session', lecture: 'Do 2 weekend review sessions', bell: 'Beat the clock to a review session' };
const PTS = 100, ALL_BONUS = 250;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

export class Activities {
  constructor(game) {
    this.g = game;
    this.hp = load('dd.hp', 0);
    this.gpa = load('dd.gpa', { n: 0, sum: 0, log: [] });
    this.halls = {}; // name -> { x, z }
    for (const b of game.world.buildings) {
      if (!b.n || b.hidden || this.halls[b.n] || !COURSES.some((c) => c.hall === b.n)) continue;
      let x = 0, z = 0; const n = b.r.length / 2; for (let i = 0; i < b.r.length; i += 2) { x += b.r[i] / 10; z += b.r[i + 1] / 10; }
      this.halls[b.n] = { x: x / n, z: z / n };
    }
    this.day = load('dd.todo', null);
    if (!this.day || this.day.date !== today()) this.rollDay();
    else if (!this.day.tasks.some((t) => GAME_TASKS.some((q) => q.k === t.k))) { // lists rolled before mini-games existed
      const q = GAME_TASKS[[...this.day.date].reduce((h, c) => h + c.charCodeAt(0), 0) % GAME_TASKS.length];
      this.day.tasks.splice(2, 0, { ...q, have: 0 }); save('dd.todo', this.day);
    }
    this.lec = null;
    this.mg = new MiniGames(game, this);
    this.ach = new Achievements(this);
    this.renderTracker();
  }

  get weekend() { return isWeekend(this.g.weekday); }

  // ---------- to-do ----------
  rollDay() {
    const d = today(), r = rng([...d].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7));
    const courses = COURSES.filter((c) => this.halls[c.hall]);
    const c = courses[Math.floor(r() * courses.length)];
    const left = VISITS.filter((v) => PASSPORT.some((p) => p.n === v));
    const v = left[Math.floor(r() * left.length)];
    const wk = this.weekend; // no lectures on weekends: halls hold review sessions instead (same quiz, same GPA)
    const extras = shuffle(EXTRAS.filter((e) => e.k !== 'stamp' || this.g.stamps.size < PASSPORT.length), r).slice(0, 2).map((e) => (wk && WEEKEND_TEXT[e.k] ? { ...e, text: WEEKEND_TEXT[e.k] } : e));
    const gameTask0 = GAME_TASKS[Math.floor(r() * GAME_TASKS.length)], gameTask = wk && WEEKEND_TEXT[gameTask0.k] ? { ...gameTask0, text: WEEKEND_TEXT[gameTask0.k] } : gameTask0;
    this.day = { date: d, bonus: false, tasks: [
      { k: 'course', code: c.code, n: 1, have: 0, text: wk ? `Join the ${c.code} review in ${c.hall}` : `Attend ${c.code} in ${c.hall}` },
      { k: 'visit', place: v, n: 1, have: 0, text: VISIT_TEXT[v] || `Visit ${v}` },
      { ...gameTask, have: 0 },
      ...extras.map((e) => ({ ...e, have: 0 })),
    ] };
    save('dd.todo', this.day);
  }
  target(t) {
    if (t.k === 'course') { const c = COURSES.find((c) => c.code === t.code), h = c && this.halls[c.hall]; return h ? { x: h.x, z: h.z, name: c.hall } : null; }
    if (t.k === 'visit') { const p = PASSPORT.find((p) => p.n === t.place); return p ? { x: p.x, z: p.z, name: p.n } : null; }
    if (t.k === 'pet' || t.k === 'ball') { const d = this.g.dubsInfo(); return { x: d.x, z: d.z, name: 'Dubs' }; }
    if (t.k === 'lecture' || t.k === 'ace') { const p = this.g.player.pos; let best = null, bd = 1e9; for (const [n, h] of Object.entries(this.halls)) { const d = Math.hypot(h.x - p.x, h.z - p.z); if (d < bd) { bd = d; best = { x: h.x, z: h.z, name: n }; } } return best; }
    return null;
  }
  emit(type, data) {
    this.mg?.onEvent(type, data);
    if (this.day.date !== today()) { this.rollDay(); }
    let changed = false;
    for (const t of this.day.tasks) {
      if (t.have >= t.n) continue;
      const hit = (t.k === type && (type !== 'visit' || t.place === data)) || (t.k === 'course' && type === 'lecture' && data?.code === t.code) || (t.k === 'ace' && type === 'lecture' && data?.correct >= 4);
      if (!hit) continue;
      t.have++; changed = true;
      if (t.have >= t.n) { this.addHP(PTS); this.g.ui.banner(`To-do done · +${PTS} Husky Points`, t.text); }
    }
    if (changed && !this.day.bonus && this.day.tasks.every((t) => t.have >= t.n)) {
      this.day.bonus = true; this.addHP(ALL_BONUS); setTimeout(() => this.g.ui.banner(`All done today · +${ALL_BONUS} bonus`, 'Husky of the Day'), 3400);
      this.ach.check('allDone');
    }
    if (changed) { save('dd.todo', this.day); this.renderTracker(); }
    this.ach.check(type, data);
  }
  addHP(n) { this.hp += n; save('dd.hp', this.hp); }
  get gpaText() { return this.gpa.n ? (this.gpa.sum / this.gpa.n).toFixed(2) : '—'; }
  renderTracker() {
    const el = $('#todo'); if (!el) return;
    const ts = this.day.tasks, done = ts.filter((t) => t.have >= t.n).length;
    el.innerHTML = `<div class="td-h">To-do <b>${done}/${ts.length}</b><span>${this.hp} HP · GPA ${this.gpaText}</span></div>` +
      ts.map((t) => `<div class="td ${t.have >= t.n ? 'ok' : ''}"><i>${t.have >= t.n ? '✔' : '○'}</i>${esc(t.text)}${t.n > 1 && t.have < t.n ? ` <em>${t.have}/${t.n}</em>` : ''}</div>`).join('');
  }
  showPlanner() {
    const g = this.g, el = $('#planner'), ts = this.day.tasks;
    const log = this.gpa.log.slice(-5).reverse();
    el.innerHTML = `<button class="close" data-close>✕</button><div class="kick">Today's to-do</div><h2>${ts.filter((t) => t.have >= t.n).length} / ${ts.length} done</h2>
      <p>Finish items for <b>${PTS} Husky Points</b> each, and all of them for a ${ALL_BONUS} bonus. A new list every day. Tap one to set a waypoint or start it.</p>
      <div class="pl-list">${ts.map((t, i) => `<button class="pl ${t.have >= t.n ? 'ok' : ''}" data-i="${i}"><i>${t.have >= t.n ? '✔' : '○'}</i><span>${esc(t.text)}</span><em>${t.have >= t.n ? 'Done' : t.n > 1 ? `${t.have}/${t.n}` : GAME_TASKS.some((q) => q.k === t.k) ? 'Play ›' : 'Go ›'}</em></button>`).join('')}</div>
      <div class="pl-stats"><div><b>${this.hp}</b><small>Husky Points</small></div><div><b>${this.gpaText}</b><small>GPA · ${this.gpa.n} lecture${this.gpa.n === 1 ? '' : 's'}</small></div></div>
      ${log.length ? `<div class="kick" style="margin-top:12px">Recent lectures</div><div class="pl-log">${log.map((l) => `<div><span>${esc(l.code)}</span><span>${l.c}/${PER_LECTURE}</span><b>${l.gp.toFixed(1)}</b></div>`).join('')}</div>` : ''}
      ${this.mg.html()}
      ${this.ach.html()}
      ${this.scheduleHTML()}`;
    el.classList.remove('hidden'); g.ui.open = 'planner';
    el.querySelector('[data-close]').onclick = () => g.ui.closeAll();
    this.mg.bind(el);
    el.querySelectorAll('[data-i]').forEach((b) => b.onclick = () => { const t = ts[+b.dataset.i]; if (t.have >= t.n) return; if (GAME_TASKS.some((q) => q.k === t.k)) { g.ui.closeAll(); this.mg.start(t.k); return; } const w = this.target(t); if (!w) return; g.waypoint = w; g.ui.closeAll(); g.ui.toast(`Waypoint: ${w.name}`); });
    el.querySelectorAll('[data-hall]').forEach((b) => b.onclick = () => { const h = this.halls[b.dataset.hall]; if (!h) return; g.waypoint = { x: h.x, z: h.z, name: b.dataset.hall }; g.ui.closeAll(); g.ui.toast(`Waypoint: ${b.dataset.hall}`); });
  }
  // which course meets in each hall during a given hour (halls with several courses rotate hourly)
  schedule(hour) {
    const out = [];
    for (const hall of Object.keys(this.halls)) { const cs = COURSES.filter((c) => c.hall === hall); if (cs.length) out.push({ hall, c: cs[Math.floor(hour) % cs.length] }); }
    return out.sort((a, b) => a.c.code.localeCompare(b.c.code));
  }
  scheduleHTML() {
    const h = Math.floor(this.g.hour), fmt = (x) => { x = ((x % 24) + 24) % 24; return `${x % 12 || 12}${x < 12 ? 'am' : 'pm'}`; };
    const now = this.schedule(h), next = this.schedule(h + 1);
    const head = this.weekend ? `No lectures today (weekend) · review sessions open · tap for a waypoint` : `Lectures now · ${fmt(h)}–${fmt(h + 1)} · tap for a waypoint`;
    return `<div class="kick" style="margin-top:12px">${head}</div><div class="pl-sched">${now.map((s) => {
      const n = next.find((q) => q.hall === s.hall), nx = n && n.c !== s.c ? n.c.code : null;
      return `<button data-hall="${esc(s.hall)}"><b>${esc(s.c.code)}</b><span>${esc(s.hall)}</span>${nx ? `<em>next: ${esc(nx)}</em>` : ''}</button>`;
    }).join('')}</div>`;
  }

  // ---------- lectures ----------
  hallNear(bi) { const b = this.g.world.buildings[bi]; return b && b.n && this.halls[b.n] ? b.n : null; }
  courseAt(hall) {
    const cs = COURSES.filter((c) => c.hall === hall); if (!cs.length) return null;
    const want = this.day.tasks.find((t) => t.k === 'course' && t.have < t.n && cs.some((c) => c.code === t.code));
    if (want) return cs.find((c) => c.code === want.code);
    return cs[Math.floor(this.g.hour) % cs.length]; // halls with two courses alternate by the hour (see schedule())
  }
  promptFor(hall) { const c = this.courseAt(hall); return c ? `${this.weekend ? 'Weekend review:' : 'Sit in on'} ${c.code} · ${hall}` : null; }
  startLecture(hall) {
    const c = this.courseAt(hall); if (!c) return false;
    const r = rng((Date.now() & 0x7fffffff) ^ 0x9e3779b9);
    const qs = shuffle(c.qs, r).slice(0, PER_LECTURE).map(([q, ch, k]) => { const order = shuffle(ch.map((_, i) => i), r); return { q, ch: order.map((i) => ch[i]), k: order.indexOf(k) }; });
    const mates = shuffle(CLASSMATES, r).slice(0, 5).map((n) => ({ n, skill: 0.5 + r() * 0.4, s: 0 }));
    this.lec = { c, hall, qs, i: -1, phase: 'intro', t: 0, score: 0, correct: 0, mates, picked: null, r, weekend: this.weekend };
    this.g.ui.open = 'lecture'; $('#lecture').classList.remove('hidden');
    this.renderLecture();
    return true;
  }
  advance() {
    const L = this.lec; if (!L) return;
    if (L.phase === 'intro' || L.phase === 'reveal') this.nextQ();
    else if (L.phase === 'end') this.g.ui.closeAll();
  }
  nextQ() {
    const L = this.lec; L.i++;
    if (L.i >= L.qs.length) return this.finish();
    L.phase = 'q'; L.t = Q_TIME; L.picked = null; this.renderLecture();
  }
  pick(n) {
    const L = this.lec; if (!L || L.phase !== 'q' || n < 1 || n > 4) return;
    L.picked = n - 1; this.reveal();
  }
  reveal() {
    const L = this.lec, q = L.qs[L.i];
    const ok = L.picked === q.k;
    if (ok) { L.correct++; L.score += Math.round(500 + 500 * (L.t / Q_TIME)); }
    for (const m of L.mates) if (L.r() < m.skill) m.s += Math.round(500 + 500 * (0.25 + L.r() * 0.7));
    L.phase = 'reveal'; L.last = ok; L.wait = 2.2; this.renderLecture();
  }
  finish() {
    const L = this.lec, gp = GRADE[L.correct];
    L.phase = 'end'; L.gp = gp;
    this.gpa.n++; this.gpa.sum += gp; this.gpa.log.push({ code: L.c.code, c: L.correct, gp }); this.gpa.log = this.gpa.log.slice(-20); save('dd.gpa', this.gpa);
    this.addHP(Math.round(L.score / 50));
    this.renderLecture();
    this.emit('lecture', { code: L.c.code, correct: L.correct });
    this.renderTracker();
  }
  update(dt) {
    this.mg.update(dt);
    const L = this.lec; if (!L) return;
    if (L.phase === 'q') {
      L.t -= dt;
      const bar = document.querySelector('#lecture .lq-bar i'); if (bar) bar.style.width = `${Math.max(0, L.t / Q_TIME) * 100}%`;
      if (L.t <= 0) { L.t = 0; L.picked = -1; this.reveal(); }
    } else if (L.phase === 'reveal' && (L.wait -= dt) <= 0) this.nextQ();
  }
  close() { this.lec = null; $('#lecture').classList.add('hidden'); }
  renderLecture() {
    const L = this.lec, el = $('#lecture'), c = L.c;
    const head = `<button class="close" data-close>✕</button><div class="kick">${L.weekend ? 'Weekend review · ' : ''}${esc(c.hall)} · ${esc(c.prof)}</div><h2>${esc(c.code)} <small>${esc(c.title)}</small></h2>`;
    if (L.phase === 'intro') {
      el.innerHTML = `${head}<div class="lq-board">“${esc(c.intro)}”</div>
        <p>${PER_LECTURE} questions, ${Q_TIME} seconds each. Faster right answers score more. Your result counts toward your GPA.</p>
        <button class="btn" data-go><span class="k">E</span>Take a seat</button>`;
    } else if (L.phase === 'q' || L.phase === 'reveal') {
      const q = L.qs[L.i], rv = L.phase === 'reveal';
      el.innerHTML = `${head}<div class="lq-top"><span>Question ${L.i + 1} / ${L.qs.length}</span><span>${L.score} pts</span></div>
        <div class="lq-bar"><i style="width:${rv ? 0 : 100}%"></i></div>
        <div class="lq-q">${esc(q.q)}</div>
        <div class="lq-ch">${q.ch.map((t, i) => `<button class="lq-o ${rv ? (i === q.k ? 'right' : i === L.picked ? 'wrong' : 'dim') : ''}" data-o="${i + 1}"><span class="k">${i + 1}</span>${esc(t)}</button>`).join('')}</div>
        ${rv ? `<div class="lq-fb ${L.last ? 'ok' : 'no'}">${L.last ? 'Correct!' : L.picked === -1 ? 'Time\'s up!' : 'Not quite.'}</div>` : ''}`;
    } else {
      const board = [...L.mates.map((m) => ({ n: m.n, s: m.s })), { n: 'You', s: L.score, me: true }].sort((a, b) => b.s - a.s);
      const rank = board.findIndex((b) => b.me) + 1;
      el.innerHTML = `${head}<div class="lq-end"><div><b>${L.correct}/${L.qs.length}</b><small>correct</small></div><div><b>${L.gp.toFixed(1)}</b><small>grade</small></div><div><b>#${rank}</b><small>of ${board.length}</small></div></div>
        <div class="lq-lb">${board.map((b, i) => `<div class="${b.me ? 'me' : ''}"><span>${i + 1}. ${esc(b.n)}</span><b>${b.s}</b></div>`).join('')}</div>
        <p>+${Math.round(L.score / 50)} Husky Points · GPA now <b>${this.gpaText}</b></p>
        <button class="btn" data-go><span class="k">E</span>Leave ${L.weekend ? 'review' : 'lecture'}</button>`;
    }
    el.querySelector('[data-close]').onclick = () => this.g.ui.closeAll();
    el.querySelector('[data-go]')?.addEventListener('click', () => this.advance());
    el.querySelectorAll('[data-o]').forEach((b) => b.onclick = () => this.pick(+b.dataset.o));
  }
}
