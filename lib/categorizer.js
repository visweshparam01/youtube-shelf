// Suggests a category, an intensity and whether a title is time-sensitive, from the words alone.
// Channel names come first, then words in the title. Only whole words match, and when nothing
// matches the video is left for you to sort. To teach it a new channel or word, add it to a list.

export const CATEGORIES = [
  "Podcasts",
  "AI, Tech & Engineering",
  "Business, Growth & Marketing",
  "Mind, Psychology & Habits",
  "Philosophy, Society & Culture",
  "Sports & Cricket",
  "Arts, Craft & Media",
  "Skills & Deep Tutorials",
  "Life & Wind-Down",
];
const [PODCASTS, TECH, BUSINESS, MIND, SOCIETY, SPORTS, ARTS, SKILLS, LIFE] = CATEGORIES;

// ---------- channels ----------
// "Josh Talks" also matches "Josh Talks Malayalam". With = in front, only the exact name does.
const CHANNELS = {
  [PODCASTS]: `
    BeerBiceps, The Ranveer Show, Ranveer Allahbadia, TRS Clips, TRS Hindi, Raj Shamani, Figuring Out, Nikhil Kamath, =WTF, WTF is, People by WTF,
    Prakhar Ke Pravachan, Prakhar Gupta, The Seen and the Unseen, Amit Varma, Cyrus Says, IVM Podcasts, Dostcast, =Vaad, ANI Podcast, ANI Podcast with Smita Prakash,
    Abhijit Chavda, Unfiltered by Samdish, The Neon Show, Indian Silicon Valley, Bharatvaarta, Puliyabaazi, The Desi Crime Podcast, The Barbershop with Shantanu,
    BarberShop with Shantanu, Gut Feeling with Dr Pal, The Habit Coach, Lex Fridman, Lex Clips, Joe Rogan, PowerfulJRE, JRE Clips, The Diary Of A CEO, The Diary Of A CEO Clips,
    Chris Williamson, Modern Wisdom, Andrew Huberman, Huberman Lab, Tim Ferriss, Dwarkesh Patel, All-In Podcast, My First Million, Lenny's Podcast, =Acquired,
    Jay Shetty Podcast, Theo Von, Shawn Ryan Show, Conversations with Tyler, Founders Podcast, 20VC, The Knowledge Project, Rich Roll, Invest Like The Best,
    Steven Bartlett, Lewis Howes, The School of Greatness, Naval Podcast, Latent Space, No Priors, Hard Fork, The Daily Show Podcast, Club Random, SmartLess, Armchair Expert`,
  [TECH]: `
    Technical Guruji, Trakin Tech, Geekyranjit, C4ETech, Tech Burner, Beebom, Gyan Therapy, TechWiser, Tech Wiser, Varun Mayya, Tamil Tech, Jayaraj G Nath, ISRO,
    Fireship, Two Minute Papers, Marques Brownlee, MKBHD, Linus Tech Tips, Mrwhosetheboss, Dave2D, The Verge, ColdFusion, AI Explained, Matt Wolfe, Matthew Berman, Wes Roth,
    Nate Herk, Cole Medin, Andrej Karpathy, Yannic Kilcher, 3Blue1Brown, Veritasium, Real Engineering, Practical Engineering, Lesics, Computerphile, Numberphile,
    Theo t3 gg, ThePrimeagen, ThePrimeTime, Hussein Nasser, ByteByteGo, Anthropic, =Claude, OpenAI, Google DeepMind, Google for Developers, NVIDIA, NASA, Scott Manley,
    SmarterEveryDay, Mark Rober, Steve Mould, ElectroBOOM, Kurzgesagt, Asianometry, Undecided with Matt Ferrell, Austin Evans, Unbox Therapy, Hak5, NetworkChuck, GitHub,
    Microsoft Developer, AWS Events, Stuff Made Here, Interesting Engineering, The Engineering Mindset, PBS Space Time, Sabine Hossenfelder, Dr Becky`,
  [BUSINESS]: `
    Think School, Ankur Warikoo, =warikoo, CA Rachana Ranade, Pranjal Kamra, Akshat Shrivastava, Finology, Labour Law Advisor, Asset Yogi, Zerodha, Groww, ET Money, Shark Tank,
    Backstage with Millionaires, GrowthX, The Ken, Zero1 by Zerodha, Sharan Hegde, Finance With Sharan, Kushal Lodha, Pushkar Raj Thakur, Invest Aaj For Kal, Digital Deepak,
    Dr Vivek Bindra, Saheli Chatterjee, CNBC, Moneycontrol, The Economic Times, Neil Patel, HubSpot, Ahrefs, Semrush, Alex Hormozi, GaryVee, Y Combinator, Garry Tan, Slidebean,
    Company Man, How Money Works, MagnatesMedia, Modern MBA, Bloomberg Originals, Bloomberg Television, Harvard Business Review, vidIQ, Think Media, Colin and Samir,
    Marketing Against the Grain, Exposure Ninja, Brian Dean, Logically Answered, Wall Street Journal, The Wall Street Journal, Startup Archive, Greg Isenberg, Starter Story,
    Dan Martell, Simon Squibb, Valuetainment, Russell Brunson, Iman Gadzhi, Film Booth, Channel Makers, Creator Insider`,
  [MIND]: `
    Josh Talks, Sandeep Maheshwari, Shwetabh Gangwar, SeeKen, YEBOOK, Ali Abdaal, Thomas Frank, Matt D'Avella, Better Ideas, Improvement Pill, HealthyGamerGG, Therapy in a Nutshell,
    Psych2Go, DoctorRamani, Dr Ramani, Jordan B Peterson, Mel Robbins, Cal Newport, Jay Shetty, Charisma on Command, Justin Sung, Struthless, The Diary of a Psychologist,
    Practical Psychology, Productivity Game, FightMediocrity, Nathaniel Drew, Elizabeth Filips, Dr Tracey Marks, Simon Sinek, Tony Robbins, Motivation Madness, Be Inspired`,
  [SOCIETY]: `
    Sadhguru, Acharya Prashant, Swami Mukundananda, Gaur Gopal Das, Vedanta Society of New York, OSHO, Art of Living, Dhruv Rathee, Mohak Mangal, Soch by Mohak Mangal, Nitish Rajput,
    Abhi and Niyu, ThePrint, The Print, The Wire, Newslaundry, The Deshbhakt, Ravish Kumar Official, StudyIQ, Study IQ, Drishti IAS, Praveen Mohan, Project Shivoham, Epified,
    Madan Gowri, Julius Manuel, Astro Arun Pandit, Astrotalk, Johnny Harris, =Vox, The School of Life, Academy of Ideas, Einzelganger, Philosophize This, =TED, TED-Ed, TEDx Talks,
    Big Think, Aperture, Pursuit of Wonder, Wisecrack, CaspianReport, RealLifeLore, PolyMatter, Wendover Productions, DW Documentary, BBC Ideas, After Skool, Kings and Generals,
    OverSimplified, Intelligence Squared, Alan Watts, Like Stories of Old, Nerdwriter, Jubilee, Religion For Breakfast, History Matters, VisualPolitik`,
  [SPORTS]: `
    Cricbuzz, ESPNcricinfo, Star Sports, BCCI, =ICC, =IPL, Indian Premier League, Aakash Chopra, R Ashwin, =Ashwin, Sports Tak, SportsTak, Harsha Bhogle, Oaktree Sports, RevSportz, InsideSport,
    CricTracker, Cricket Australia, cricket.com.au, England Cricket, England & Wales Cricket Board, Pakistan Cricket, BLACKCAPS, Sri Lanka Cricket, Windies Cricket, Bangladesh Cricket,
    Chennai Super Kings, Mumbai Indians, Royal Challengers Bengaluru, Royal Challengers Bangalore, Kolkata Knight Riders, Rajasthan Royals, Sunrisers Hyderabad, Delhi Capitals, Punjab Kings,
    Gujarat Titans, Lucknow Super Giants, Women's Premier League, Wisden, The Grade Cricketer, Jarrod Kimber, Good Areas, Willow, Fox Cricket, Sky Sports, TNT Sports, Robelinda, Cricket Mentoring,
    Breakfast with Champions, AB de Villiers 360, ABdeVilliers360, Bharat Army, Sony Sports, FanCode, Pro Kabaddi, Indian Super League, Kerala Blasters, FIFA, UEFA, Premier League, LALIGA,
    FC Barcelona, Real Madrid, Manchester United, Liverpool FC, Tifo, The Athletic, Formula 1, The Race, Driver61, NBA, WWE, Olympics, BWF TV, Badminton World, Tennis TV, Wimbledon, ATP Tour,
    GothamChess, ChessBase India, agadmator, Secret Base`,
  [ARTS]: `
    T-Series, Sony Music India, Sony Music South, Zee Music, Saregama, Think Music India, Muzik247, Coke Studio, A R Rahman, YRF, Dharma Productions, Netflix India, Prime Video India, JioHotstar,
    Film Companion, Galatta Plus, Baradwaj Rangan, Anupama Chopra, The Hollywood Reporter India, Sucharita Tyagi, Pratik Borade, Kappa TV, Sun TV,
    Every Frame a Painting, StudioBinder, Lessons from the Screenplay, Corridor Crew, Peter McKinnon, NPR Music, Rick Beato, Proko, Marco Bucci, Jazza, The Futur, Adam Savage's Tested,
    Blacktail Studio, Cinema Therapy, CinemaSins, Thomas Flight, Vevo, KEXP, Tiny Desk, Moma, Sotheby's, In Depth Cine, Wolfcrow, Casey Neistat`,
  [SKILLS]: `
    CodeWithHarry, Apna College, Krish Naik, CampusX, Telusko, Jenny's Lectures, Gate Smashers, Kunal Kushwaha, Chai aur Code, Hitesh Choudhary, Love Babbar, CodeHelp, take U forward, takeUforward,
    edureka, Simplilearn, Great Learning, Intellipaat, WsCube Tech, codebasics, LearnVern, Brototype, Error Makes Clever, Physics Wallah, Unacademy, Vedantu, Khan Academy, NPTEL, nptelhrd, Satish K Videos,
    freeCodeCamp, Traversy Media, The Net Ninja, Net Ninja, Programming with Mosh, Corey Schafer, Kevin Stratvert, Leila Gharani, ExcelIsFun, Alex The Analyst, Luke Barousse, StatQuest, Data with Baraa,
    MIT OpenCourseWare, Stanford Online, =CS50, CrashCourse, Google Career Certificates, BBC Learning English, English with Lucy, Web Dev Simplified, Tech With Tim, sentdex, DeepLearningAI, Flux Academy,
    JavaScript Mastery, TechWorld with Nana, SuperSimpleDev, Bro Code, W3Schools, Coursera, Udacity, Adobe Creative Cloud, Casey Faris, Justin Brown Primal Video, Analytics Mania, Measure School, MeasureSchool`,
  [LIFE]: `
    Village Cooking Channel, Village Food Channel, Firoz Chuttipara, Shaan Geo, Kabita's Kitchen, Ranveer Brar, Chef Ranveer Brar, Sanjeev Kapoor Khazana, Kunal Kapur, Your Food Lab, Hebbars Kitchen,
    Nisha Madhulika, CookingShooking, Curly Tales, Mark Wiens, Best Ever Food Review Show, Tech Travel Eat, Irfan's View, Food Lovers TV, Delhi Food Walks, Visa2Explore, Mountain Trekker, Passenger Paramvir,
    Flying Beast, Mumbiker Nikhil, Sourav Joshi Vlogs, Tanya Khanijow, Kritika Goel, Karl Rock, Nomadic Indian, Safari TV, =Safari, CarryMinati, BB Ki Vines, Ashish Chanchlani, TVF, The Viral Fever, FilterCopy, Dice Media,
    Karikku, Parithabangal, Nakkalites, Put Chutney, Zakir Khan, Kenny Sebastian, Abhishek Upmanyu, Anubhav Singh Bassi, Samay Raina, Kanan Gill, Biswa Kalyan Rath, Tanmay Bhat, Aiyyo Shraddha,
    Rahul Subramanian, Lofi Girl, Yoga With Adriene, Satvic Movement, FitTuber, Scenic Relaxation, Nature Relaxation Films, Liziqi, MrBeast, Techno Gamerz, Triggered Insaan, Slayy Point, Pearle Maaney, M4 Tech,
    Joshua Weissman, Babish Culinary Universe, Bon Appetit, Tasty, Never Too Small, Binging with Babish, Yes Theory, Drew Binsky, Primitive Technology`,
};

// ---------- words that say what kind of video it is ----------
// These are read before the subject, so "AI full course" is a course and "Cricket podcast" a podcast.
const KINDS = [
  [ARTS, `official trailer, trailer, teaser, official video, official music video, music video, video song, lyrical video, lyric video, lyrical, full song, jukebox, official audio, audio launch, full movie, short film,
    web series, movie review, film review, season 1, season 2, season 3, season 4, season 5, behind the scenes, making of, live concert, unplugged`],
  [SKILLS, `tutorial, tutorials, full course, crash course, free course, course, courses, masterclass, bootcamp, lecture, lectures, for beginners, beginners guide, beginner to advanced,
    zero to hero, step by step, complete guide, ultimate guide, full guide, walkthrough, in one shot, one shot, in one video, learn with me, learn how to, how to use, how to code,
    how to edit, from scratch, hands on, workshop, roadmap, interview questions, interview preparation, interview tips, mock interview, job interview, coding interview, spoken english, grammar, marathon class, revision,
    solved problems, cheat sheet, webinar, ट्यूटोरियल, पूरा कोर्स`],
  [PODCASTS, `podcast, podcasts, full podcast, full episode, episode, ep, full interview, exclusive interview, interview with, in conversation with, in conversation, a conversation with, conversation with, long form, fireside chat,
    figuring out, the ranveer show, trs, wtf is, ask me anything, ama, sits down with, roundtable, पॉडकास्ट, இன்டர்வியூ, പോഡ്കാസ്റ്റ്`],
];
// Phrases that contain one of those words but mean something else.
const NOT_KINDS = `of course, main course, golf course, race course, obstacle course, collision course, course correction, course of action, learned my lesson, life lesson, life lessons, history lesson, ep review, podcast setup, podcast equipment`;

// ---------- words in the title ----------
const WORDS = {
  [SPORTS]: `
    cricket, cricketer, cricketers, ipl, wpl, t20, t20i, t20is, odi, odis, test match, test series, test cricket, world cup, t20 world cup, champions trophy, asia cup, ranji, ranji trophy, duleep trophy, vijay hazare, syed mushtaq ali,
    border gavaskar, bgt, the ashes, wtc, wtc final, bbl, psl, sa20, the hundred, county cricket, gully cricket, tennis ball cricket, box cricket, women's cricket, match highlights,  innings, wicket, wickets, hat trick, super over,
    batting, batsman, batter, batters, bowling, bowler, bowlers, fast bowler, fast bowling, spinner, spin bowling, leg spin, off spin, yorker, yorkers, googly, doosra, reverse swing, cover drive, helicopter shot, sixes, sixer, double century, triple century,
    wicketkeeper, wicket keeping, fielding, powerplay, death overs, run chase, net practice, nets session, playing 11, playing xi, dream11, pitch report,  mega auction, ipl auction, mini auction, drs, lbw, umpire, third umpire,
    team india, indian cricket, men in blue, csk, rcb, kkr, srh, lsg, rr vs, mi vs, vs mi, dc vs, gt vs, pbks, bcci, icc, wankhede, eden gardens, chepauk, chinnaswamy, narendra modi stadium,  mcg, gabba,
    virat kohli, kohli, rohit sharma, ms dhoni, dhoni, thala, sachin, sachin tendulkar, tendulkar, rahul dravid, dravid, sehwag, yuvraj singh, sourav ganguly, ganguly, vvs laxman, kapil dev, gavaskar, jasprit bumrah, bumrah, hardik pandya, ravindra jadeja, jadeja,
    rishabh pant, shubman gill, kl rahul, suryakumar yadav,  sanju samson, yashasvi jaiswal, jaiswal, vaibhav suryavanshi, mohammed shami, shami, siraj, kuldeep yadav, axar patel, shreyas iyer, abhishek sharma, tilak varma, gautam gambhir, gambhir, ashwin,
    smriti mandhana, harmanpreet kaur, jemimah rodrigues, shafali verma, mithali raj, jhulan goswami, ravi shastri, harsha bhogle, steve smith, pat cummins, mitchell starc, travis head, glenn maxwell, david warner, ricky ponting, shane warne, glenn mcgrath,
    joe root, ben stokes, bazball, jofra archer, james anderson, babar azam, shaheen afridi, shoaib akhtar, wasim akram, kane williamson, ab de villiers, dale steyn, kagiso rabada, chris gayle, brian lara, muralitharan, sangakkara, malinga, rashid khan,
    football, footballer, soccer, messi, ronaldo, neymar, mbappe, haaland, premier league, la liga, champions league, isl, kerala blasters, goalkeeper, free kick, penalty shootout, transfer news, fifa,
    formula 1, f1, grand prix,  verstappen, motogp, tennis, wimbledon, djokovic, nadal, federer, alcaraz, badminton, pv sindhu, saina nehwal, satwik chirag, kabaddi, pro kabaddi, hockey, olympics, olympic, asian games, commonwealth games, neeraj chopra, javelin,
    chess, gukesh, praggnanandhaa, vishy anand, magnus carlsen, basketball, nba, wrestling, wwe, ufc, boxing, athletics, sports, क्रिकेट, कोहली, धोनी, கிரிக்கெட், தோனி, ക്രിക്കറ്റ്`,
  [TECH]: `
    react js, reactjs, react native, rust programming, rust lang, science news, mechanical engineering, electrical engineering, google pixel, ai, a i, artificial intelligence, agi, machine learning, deep learning, neural network, neural networks, llm, llms, large language model, large language models, generative ai, gen ai, chatgpt, gpt, gpt 4, gpt 5, openai, claude, claude code, anthropic, gemini, copilot,
    deepseek, llama, mistral, grok, perplexity, midjourney, stable diffusion, ai agent, ai agents, agentic, rag, mcp, prompt engineering, vibe coding, cursor ai, hugging face, transformer model, computer vision, robotics, robot, robots, humanoid,
    tech, technology, gadget, gadgets, smartphone, smartphones, iphone, ios, android,   galaxy s25, galaxy s26, oneplus, nothing phone, macbook, laptop, laptops, ipad, smartwatch, earbuds, unboxing, gpu, cpu, processor,   semiconductor, semiconductors,
    nvidia, intel, amd, qualcomm, tsmc, software, software engineer, software engineering, programming, programmer, coding, developer, developers, javascript, typescript, python, java, golang,  cpp,  nextjs, node js, backend, frontend, full stack, api, apis, database, databases,
    sql, postgres, docker, kubernetes, linux, ubuntu, github, git, devops, cloud computing, aws, azure, system design, algorithm, algorithms, data structures, dsa, open source, cybersecurity, cyber security, hacking, hacker, hackers, encryption, blockchain, web3, quantum computing,
    operating system,  server, servers, engineering, engineer, engineers,  civil engineering,  electronics, arduino, raspberry pi, 3d printing, drone, drones, rocket, rockets, spacex, isro, nasa, chandrayaan, gaganyaan, aditya l1, satellite, satellites, space station, telescope,
    black hole, black holes, physics, quantum, nuclear reactor,  electric vehicle, ev battery, ev, evs, battery technology, ola electric, upi works, digital india, jio 5g, 5g, 6g, bullet train, vande bharat,  how it is made,  scientist, scientists, maths, mathematics`,
  [BUSINESS]: `
    get rich, rich dad, business, businesses, business model, business case study, case study, startup, startups, start up, entrepreneur, entrepreneurs, entrepreneurship, founder, founders, ceo,   unicorn, venture capital,  funding, bootstrapped, solopreneur, side hustle, side hustles, passive income, freelancing, freelancer,
    freelance, agency, dropshipping, ecommerce, e commerce, d2c, saas, product market fit, product management, product manager, go to market, marketing, marketer, digital marketing, content marketing, email marketing, influencer marketing, affiliate marketing, performance marketing, marketing analytics, google analytics, ga4, seo,
    copywriting, branding, personal brand, personal branding, brand strategy, advertising,  facebook ads, google ads, meta ads, sales, selling, cold email, cold calling, lead generation, funnel, funnels, landing page,  growth hacking, grow on youtube, youtube algorithm, youtube growth, youtube channel, youtube monetization, get more views, get subscribers,
    grow on instagram, instagram growth, linkedin, creator economy, finance, personal finance, money,  wealth, wealthy, millionaire, billionaire, crore, crores, lakh, lakhs, salary, income tax, itr, gst, tax saving, invest, investing, investment, investments, investor, investors, stock market, share market, stocks,  trading, trader, intraday,
    options trading, nifty, sensex, mutual fund, mutual funds, sip, index fund, index funds, etf, ipo, dividend, fixed deposit, ppf, nps, epf, credit card, credit cards, home loan, emi, real estate, gold price, bitcoin, crypto, cryptocurrency, inflation, recession, economy, economics, gdp, rbi,  union budget, sebi, zerodha, groww, zomato, swiggy, zepto, blinkit,
    flipkart, meesho, reliance, ambani, adani, tata group, ratan tata, infosys, shark tank, warren buffett, charlie munger, rakesh jhunjhunwala, negotiation, pricing, mba, iim, career, careers, job market, layoffs, resume, remote work, बिजनेस, बिज़नेस, शेयर बाजार, பிசினஸ், ബിസിനസ്`,
  [MIND]: `
    psychology, psychological, psychologist, psychiatrist, therapy, therapist, mental health, mental models, mindset, habit, habits, atomic habits, productivity, productive, procrastination, procrastinating, stop procrastinating, discipline, self discipline, self improvement, self help, self control, willpower, motivation, motivational,
    focus, deep work, concentration, distraction, distractions, time management, morning routine, night routine, daily routine, second brain, note taking, notion, journaling,  burnout, stress, anxiety, anxious, depression, overthinking, trauma, adhd, autism, narcissist, narcissism, narcissistic, attachment style, attachment styles, emotional intelligence,
    emotions,  loneliness, lonely, confidence, self esteem, self worth, introvert, introverts, body language, charisma, social skills, communication skills, social anxiety, people pleasing,  relationship, relationships,  breakup, dating, marriage, dopamine, dopamine detox, brain, neuroscience,  cognitive, cognitive bias, biases,
    subconscious, subconscious mind, manifestation, law of attraction, sleep better, how to learn, how to study, study tips, study habits, learning faster, learn anything, learn faster,   goal setting,  ikigai, growth mindset, dark psychology, manipulation, persuasion, personality, intp, infj, intj, addiction, screen time, phone addiction, digital detox, आदत, आदतें, मोटिवेशन, மனநலம்`,
  [SOCIETY]: `
    indian society, indian culture, indian independence, world wars, civil war, gulf war, kargil war, at war, the war, philosophy, philosopher, philosophers, stoic, stoicism, marcus aurelius, seneca, nietzsche, plato, socrates, aristotle, kant, camus, sartre, existentialism, existential, nihilism, absurdism, ethics, morality, meaning of life, free will, consciousness, alan watts, krishnamurti, jiddu krishnamurti, osho, sadhguru, vedanta, advaita, upanishad, upanishads,
    bhagavad gita, bhagwat gita, gita, vedas, veda, mahabharata, mahabharat, ramayana, ramayan, puranas, krishna, shiva, hindu, hinduism, sanatan, buddhism, buddha, buddhist, zen, taoism, sufi, sufism, islam, christianity, bible, quran, sikh, sikhism, jain, jainism, spiritual, spirituality, karma, dharma, moksha, temple, temples, mythology, mythological, astrology,
    jyotish, kundli, horoscope, nakshatra, vedic astrology, numerology, tarot, vastu, theyyam, kathakali history, history, historical, historian, ancient, medieval, civilization, civilisation, civilizations, indus valley, harappa, empire, empires, dynasty, maurya, ashoka, gupta empire, mughal, mughals, akbar, aurangzeb, maratha, marathas, shivaji, chola, cholas, pandya,
    vijayanagara, travancore, british raj, colonialism, colonial,  freedom fighter, freedom fighters, partition, gandhi, nehru, ambedkar, subhas chandra bose, bhagat singh, sardar patel, savarkar, world war, ww1, ww2, cold war, revolution, archaeology, archaeological, politics, political, politician, politicians, election, elections, parliament, democracy,
    government, constitution, supreme court, bjp,  modi, prime minister, geopolitics, geopolitical, foreign policy, diplomacy, china, pakistan, russia, ukraine, israel, palestine, iran, taiwan, kashmir, border dispute,   army, military, nato, united nations, brics,  social issues,  cultural, cultures, tradition, traditions, caste, reservation,
    feminism, patriarchy, gender, racism, religion, religious, capitalism, communism, socialism, marxism, inequality, poverty, climate change, pollution, air pollution, urban planning, immigration, population, upsc, ias, current affairs, documentary, anthropology, sociology, linguistics, language families, literature, इतिहास, राजनीति, भगवद गीता, दर्शन, வரலாறு, ചരിത്രം`,
  [ARTS]: `
    star wars, modern art, art history, art of writing, creative writing, product design, film director, film, films, movie, movies, cinema, cinematic, cinematography, cinematographer, filmmaking, filmmaker,   screenplay, screenwriting, scriptwriting, film editing, video editing, color grading, colour grading, vfx, cgi, visual effects, animation, animator, anime, pixar, ghibli, bollywood, kollywood, mollywood, tollywood, malayalam movie, tamil movie, hindi movie,
    tamil cinema, malayalam cinema, indian cinema, hollywood, oscars, box office, satyajit ray, mani ratnam, anurag kashyap, rajamouli, lijo jose pellissery, mohanlal, mammootty, fahadh faasil, rajinikanth, kamal haasan, vijay sethupathi, shah rukh khan, srk, aamir khan, amitabh bachchan, irrfan khan, nolan, tarantino, scorsese, kubrick, spielberg, scene breakdown, video essay,
      song, songs, music, musician, musicians, singer, singing, album, guitar, piano, violin, veena, flute, tabla, mridangam, drums, raga, raag, carnatic, hindustani classical, classical music, ar rahman, a r rahman, ilaiyaraaja, ilayaraja, anirudh, arijit singh, lata mangeshkar, kishore kumar, sp balasubrahmanyam, yesudas, shreya ghoshal, music theory, music production, rap, hip hop,
    concert, cover song, karaoke, bharatanatyam, kathak, kathakali, mohiniyattam, dance, dancer, choreography, theatre, theater, acting, actor, actors, actress,  artist, artists, painting, paintings, painter, watercolor, watercolour, acrylic, oil painting, sketch, sketching, drawing, how to draw, illustration, illustrator, calligraphy, typography, graphic design, graphic designer, ui design, ux design, logo design, 
     photography, photographer, photoshoot, camera settings,   street photography, craft, crafts, handicraft, handmade, pottery, ceramics, woodworking, carpentry, knitting, crochet, embroidery, sewing, weaving, origami, resin art, architecture, architect, interior design, fashion, sculpture, museum,  writer, storytelling, novel, novelist, poetry, poem, shayari, गाना, गाने, कविता, பாடல், പാട്ട്, സിനിമ`,
  [SKILLS]: `
    excel, ms excel, google sheets, power bi, powerbi, tableau, pandas, numpy, power query, vlookup, pivot table, pivot tables, data analysis, data analytics, data analyst, statistics, figma, photoshop, illustrator tutorial, premiere pro, after effects, davinci resolve, capcut, blender, autocad, canva, wordpress, n8n, zapier, make com, subtitling, subtitles,
    public speaking, learn english, english speaking, learn hindi, learn tamil, learn malayalam, learn japanese, learn french, learn german, learn spanish, touch typing, speed reading, certification,  class 10, class 11, class 12, ncert, jee, neet, gate exam, cat exam, ielts, ssc, how to write, tips and tricks, explained with examples`,
  [LIFE]: `
    funny videos, funny moments, 24 hours, vlog, vlogs, vlogging, daily vlog, day in my life, day in the life, travel, travelling, traveling, traveller, traveler,  road trip, solo trip, bike trip, train journey, backpacking, itinerary, places to visit, things to do in, trek, trekking, hiking, camping, himalaya, himalayas, ladakh, spiti, manali, kashmir trip, goa, munnar, wayanad, varkala, alleppey, ooty, kodaikanal, rishikesh,
    hotel, resort, homestay, houseboat, street food, food, foodie, food tour, restaurant, recipe, recipes, cooking, cook,  biryani, dosa, idli, sambar, sadya, sadhya, parotta, porotta, beef fry, fish curry, chicken curry, butter chicken, paneer, chai, filter coffee, coffee, tea, dessert, cake, baking, bread, breakfast, dinner, lunch box, meal prep, mukbang, asmr, satisfying, relaxing,
    relax, relaxation, calming, lofi, lo fi, rain sounds, sleep music, study music, ambience, ambient, white noise, fireplace, meditation music, guided meditation, nature sounds, waterfall, wildlife, birds, dog, dogs, cat, cats, puppy, kitten, pets, gardening, garden, terrace garden, home tour, room tour, house tour, apartment tour, minimalism, minimalist, slow living, home decor,  yoga,
    workout, workouts, gym, fitness, weight loss, home workout, stretching,   marathon, diet,  skincare, grooming, gaming, gameplay, gta, gta 5, gta 6, minecraft, bgmi, valorant, free fire, pubg, let's play,  comedy, stand up comedy, standup comedy, stand up, standup, roast, prank, pranks, sketch comedy, memes, meme, reaction,  try not to laugh,  festival, onam, diwali, pongal, vishu,
    wedding,  खाना, रेसिपी, कॉमेडी, சமையல், പാചകം, യാത്ര`,
};
// Weaker than any subject: only used when nothing above matched.
const LAST_RESORT = [[PODCASTS, "interview, interviews, conversation, talk show, debate"], [SKILLS, "how to build, how to create, how to make a"]];

const TEAMS = "india|ind|australia|aus|england|eng|pakistan|pak|new zealand|nz|south africa|sa|rsa|sri lanka|sl|bangladesh|ban|west indies|wi|afghanistan|afg|zimbabwe|zim|ireland|ire|nepal|nep";
const MATCH = new RegExp(` (${TEAMS}) (w |women )?(vs|v) (${TEAMS}) `);
const EPISODE = / (ep|episode|e) ?\d+ /;

// ---------- matching ----------
const plain = (s) => ` ${String(s ?? "")
  .normalize("NFKD").replace(/[̀-ͯ]/g, "").normalize("NFC").toLowerCase()
  .replace(/c\+\+/g, "cpp").replace(/['’‘`]/g, "").replace(/&/g, " and ")
  .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ").trim()} `;
const listOf = (text) => [...new Set(text.split(/[,\n]/).map((w) => w.trim()).filter(Boolean))];
const words = (text) => listOf(text).map(plain).filter((w) => w.trim());

const channelNames = Object.entries(CHANNELS).flatMap(([category, text]) =>
  listOf(text).map((name) => ({ category, exact: name.startsWith("="), name: plain(name.replace(/^=/, "")) }))).sort((a, b) => b.name.length - a.name.length);
const kinds = KINDS.map(([category, text]) => [category, words(text)]);
const notKinds = words(NOT_KINDS);
const subjects = Object.entries(WORDS).map(([category, text]) => [category, words(text)]);
const lastResort = LAST_RESORT.map(([category, text]) => [category, words(text)]);

const has = (text, list) => list.some((w) => text.includes(w));

function subjectOf(title) {
  let best = null, most = 0, first = Infinity;
  for (const [category, list] of subjects) {
    // Longer phrases say more than single words. A match inside another one isn't counted twice.
    const found = list.filter((w) => title.includes(w));
    const own = found.filter((w) => !found.some((other) => other !== w && other.includes(w)));
    let score = own.reduce((sum, w) => sum + w.trim().split(" ").length, 0);
    let at = Math.min(...own.map((w) => title.indexOf(w)));
    if (category === SPORTS && MATCH.test(title)) (score += 3), (at = Math.min(at, title.search(MATCH)));
    if (score > most || (score && score === most && at < first)) [best, most, first] = [category, score, at];
  }
  return best;
}

// Returns a list with one category, or an empty one when nothing matches.
export function sortVideo({ title, channel }) {
  const by = plain(channel);
  const known = channelNames.find((c) => (c.exact ? by === c.name : by.startsWith(c.name)));
  if (known) return [known.category];
  const all = plain(title);
  const kindText = notKinds.reduce((t, phrase) => t.replaceAll(phrase, " "), all);
  for (const [category, list] of kinds) if (has(kindText, list) || (category === PODCASTS && EPISODE.test(kindText))) return [category];
  if (/ podcasts? /.test(by)) return [PODCASTS];
  const found = subjectOf(all) ?? lastResort.find(([, list]) => has(all, list))?.[0];
  return found ? [found] : [];
}

// ---------- intensity ----------
const DEEP = words(`full course, crash course, course, tutorial, lecture, masterclass, bootcamp, deep dive, explained, explanation, in depth, analysis, documentary, case study, complete guide, full guide, how to build, from scratch,
  full podcast, long form, research, theory, breakdown, one shot, step by step, workshop, system design, mental models, roadmap`);
const CHILL = words(`funny, comedy, stand up, standup, vlog, vlogs, highlights, best moments, moments, shorts, lofi, lo fi, relaxing, asmr, trailer, teaser, song, songs, music video, video song, official video, jukebox, reaction, roast, prank, recipe, street food,
  food tour, travel, trip, room tour, home tour, gameplay, unboxing, compilation, ambience, satisfying, memes, challenge, bloopers, behind the scenes`);
const DEEP_CATEGORIES = [TECH, BUSINESS, MIND, SOCIETY, SKILLS];

export function guessIntensity({ title, categories = [] }) {
  const text = notKinds.reduce((t, phrase) => t.replaceAll(phrase, " "), plain(title));
  if (has(text, CHILL)) return "chill";
  if (has(text, DEEP)) return "deep";
  return DEEP_CATEGORIES.includes(categories[0]) ? "deep" : "chill";
}

// ---------- urgent ----------
const SOON = words(`breaking news, just in, just announced, just launched, just released, just dropped, just happened, latest news, news today, today news, todays news, live updates, live news, latest update, new update, big update, major update, important update, urgent update,
  policy change, policy changes, policy update, new policy, new rule, new rules, rule change, rules changed, price hike, price drop, last date, last day, last chance, ends today, ends tonight, ends tomorrow, ending soon, ends soon, limited time, limited period, deadline, offer ends, sale ends, sale is live,
  apply now, applications open, registration open, registrations open, admissions open, results out, result declared, results declared, exam date, is finally here, launch event, launching today, releasing today, out now, algorithm update, algorithm change, monetization update, monetisation update, shutting down, is being discontinued,
  election results, weekly news, news roundup, this week in, match preview, match prediction, pitch report, playing 11 prediction, playing xi prediction, dream11 prediction, today match, todays match, before its too late, act now, starts today, starts tomorrow, ब्रेकिंग न्यूज़, ब्रेकिंग न्यूज`);

// Only for a video you add by itself. A title that names an earlier year is old news.
export function looksUrgent(title, now = Date.now()) {
  const text = plain(title), year = new Date(now).getUTCFullYear();
  const years = (text.match(/ 20\d\d(?= )/g) ?? []).map(Number);
  if (years.length && years.every((y) => y < year)) return false;
  return has(text, SOON) || /^\W*breaking\s*[:|!–—-]/i.test(String(title));
}
