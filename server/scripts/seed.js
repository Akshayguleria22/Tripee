require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const Artifact = require('../models/Artifact');
const Place = require('../models/Place');
const Review = require('../models/Review');

const connectDB = async () => {
	await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tripee');
	console.log('✅ MongoDB connected');
};

const seedData = async () => {
	try {
		await connectDB();

		console.log('🗑️  Clearing existing data...');
		await Promise.all([
			User.deleteMany({}),
			Artifact.deleteMany({}),
			Place.deleteMany({}),
			Review.deleteMany({}),
		]);
		await Review.syncIndexes();

		// ── Users ──
		console.log('👤 Creating users...');
		const admin = await User.create({
			email: 'admin@tripee.com', password: 'admin123', name: 'Admin User',
			role: 'admin', emailVerified: true, provider: 'email',
		});
		const demoUser = await User.create({
			email: 'demo@tripee.com', password: 'demo123', name: 'Demo User',
			role: 'user', emailVerified: true, provider: 'email',
		});

		// ══════════════════════════════════════════════════
		// ── Places (20 real-world locations) ──
		// ══════════════════════════════════════════════════
		console.log('🏛️  Creating places...');
		const places = {};

		places.britishMuseum = await Place.create({
			name: 'British Museum', type: 'museum',
			description: 'A public museum dedicated to human history, art and culture. One of the largest and most comprehensive museums in the world, with a permanent collection of over 8 million works.',
			address: 'Great Russell St, Bloomsbury', city: 'London', country: 'United Kingdom', postalCode: 'WC1B 3DG',
			location: { type: 'Point', coordinates: [-0.1270, 51.5194] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/86/British_Museum_%28aerial%29.jpg/640px-British_Museum_%28aerial%29.jpg',
			contact: { phone: '+44 20 7323 8299', website: 'https://www.britishmuseum.org' },
			admission: { isFree: true },
			amenities: ['wifi', 'cafe', 'gift_shop', 'restroom', 'wheelchair_accessible'],
			rating: { average: 4.7, count: 250 }, status: 'active', createdBy: admin._id,
		});

		places.louvre = await Place.create({
			name: 'Louvre Museum', type: 'museum',
			description: "The world's most-visited museum and a historic landmark in Paris. Home to the Mona Lisa and Venus de Milo, with over 380,000 objects spanning 11,000 years of civilization.",
			address: 'Rue de Rivoli', city: 'Paris', country: 'France', postalCode: '75001',
			location: { type: 'Point', coordinates: [2.3376, 48.8606] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/66/Louvre_Museum_Wikimedia_Commons.jpg/640px-Louvre_Museum_Wikimedia_Commons.jpg',
			contact: { website: 'https://www.louvre.fr' },
			admission: { isFree: false, price: { adult: 17, child: 0, currency: 'EUR' } },
			amenities: ['wifi', 'cafe', 'gift_shop', 'restroom', 'wheelchair_accessible', 'audio_guide'],
			rating: { average: 4.8, count: 320 }, status: 'active', createdBy: admin._id,
		});

		places.uffizi = await Place.create({
			name: 'Uffizi Gallery', type: 'gallery',
			description: 'A prominent art museum in the historic centre of Florence, Italy. Houses a priceless collection of Renaissance masterpieces by Botticelli, Michelangelo, Leonardo, and Raphael.',
			address: 'Piazzale degli Uffizi 6', city: 'Florence', country: 'Italy', postalCode: '50122',
			location: { type: 'Point', coordinates: [11.2558, 43.7678] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8a/Uffizi_Gallery%2C_Florence.jpg/640px-Uffizi_Gallery%2C_Florence.jpg',
			contact: { website: 'https://www.uffizi.it' },
			admission: { isFree: false, price: { adult: 20, child: 0, currency: 'EUR' } },
			amenities: ['wifi', 'cafe', 'gift_shop', 'restroom', 'audio_guide'],
			rating: { average: 4.7, count: 180 }, status: 'active', createdBy: admin._id,
		});

		places.acropolis = await Place.create({
			name: 'Acropolis of Athens', type: 'historical_site',
			description: 'An ancient citadel on a rocky outcrop above Athens containing the Parthenon, Erechtheion, and other ancient buildings. UNESCO World Heritage Site and iconic symbol of Classical civilization.',
			address: 'Athens 105 58', city: 'Athens', country: 'Greece', postalCode: '105 58',
			location: { type: 'Point', coordinates: [23.7257, 37.9715] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/da/The_Parthenon_in_Athens.jpg/640px-The_Parthenon_in_Athens.jpg',
			contact: { website: 'https://www.theacropolismuseum.gr' },
			admission: { isFree: false, price: { adult: 20, child: 0, currency: 'EUR' } },
			amenities: ['restroom', 'guided_tour'],
			rating: { average: 4.8, count: 400 }, status: 'active', createdBy: admin._id,
		});

		places.egyptian = await Place.create({
			name: 'Grand Egyptian Museum', type: 'museum',
			description: 'The largest archaeological museum in the world, dedicated to Egyptology. Located near the Pyramids of Giza, housing over 100,000 artifacts including the complete Tutankhamun collection.',
			address: 'Al Remayah Sq, Kafr Nassar', city: 'Giza', country: 'Egypt', postalCode: '12556',
			location: { type: 'Point', coordinates: [31.1278, 29.9949] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/37/Grand_Egyptian_Museum_2024_%281%29.jpg/640px-Grand_Egyptian_Museum_2024_%281%29.jpg',
			contact: { website: 'https://grandegyptianmuseum.org' },
			admission: { isFree: false, price: { adult: 600, child: 200, currency: 'EGP' } },
			amenities: ['wifi', 'cafe', 'gift_shop', 'restroom', 'wheelchair_accessible', 'guided_tour'],
			rating: { average: 4.6, count: 180 }, status: 'active', createdBy: admin._id,
		});

		places.met = await Place.create({
			name: 'The Metropolitan Museum of Art', type: 'museum',
			description: 'The largest art museum in the Americas, with a permanent collection of over 2 million works spanning 5,000 years of culture from around the world.',
			address: '1000 5th Ave', city: 'New York', country: 'United States', postalCode: '10028',
			location: { type: 'Point', coordinates: [-73.9632, 40.7794] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/30/Metropolitan_Museum_of_Art_%28The_Met%29_-_Central_Park%2C_NYC.jpg/640px-Metropolitan_Museum_of_Art_%28The_Met%29_-_Central_Park%2C_NYC.jpg',
			contact: { website: 'https://www.metmuseum.org' },
			admission: { isFree: false, price: { adult: 30, child: 0, currency: 'USD' } },
			amenities: ['wifi', 'cafe', 'gift_shop', 'restroom', 'wheelchair_accessible', 'audio_guide'],
			rating: { average: 4.8, count: 350 }, status: 'active', createdBy: admin._id,
		});

		places.tajMahal = await Place.create({
			name: 'Taj Mahal', type: 'monument',
			description: 'An ivory-white marble mausoleum built 1632-1653 by Mughal Emperor Shah Jahan for his wife Mumtaz Mahal. UNESCO World Heritage Site and one of the New Seven Wonders of the World.',
			address: 'Dharmapuri, Forest Colony', city: 'Agra', country: 'India', postalCode: '282001',
			location: { type: 'Point', coordinates: [78.0421, 27.1751] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Taj_Mahal_%28Edited%29.jpeg/640px-Taj_Mahal_%28Edited%29.jpeg',
			contact: { website: 'https://www.tajmahal.gov.in' },
			admission: { isFree: false, price: { adult: 1100, child: 0, currency: 'INR' } },
			amenities: ['restroom', 'guided_tour'],
			rating: { average: 4.9, count: 500 }, status: 'active', createdBy: admin._id,
		});

		places.kinkakuji = await Place.create({
			name: 'Kinkaku-ji (Golden Pavilion)', type: 'landmark',
			description: "A Zen Buddhist temple in Kyoto, Japan. The top two stories are completely covered in gold leaf. One of Japan's most popular buildings, attracting millions of visitors annually.",
			address: '1 Kinkakujicho, Kita Ward', city: 'Kyoto', country: 'Japan', postalCode: '603-8361',
			location: { type: 'Point', coordinates: [135.7292, 35.0394] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Kinkaku3402CBcropped.jpg/640px-Kinkaku3402CBcropped.jpg',
			contact: { website: 'https://www.shokoku-ji.jp/kinkakuji/' },
			admission: { isFree: false, price: { adult: 500, child: 300, currency: 'JPY' } },
			amenities: ['restroom', 'gift_shop'],
			rating: { average: 4.7, count: 280 }, status: 'active', createdBy: admin._id,
		});

		places.colosseum = await Place.create({
			name: 'Colosseum', type: 'monument',
			description: 'An oval amphitheatre in the centre of Rome, built of travertine limestone, tuff, and brick-faced concrete. The largest ancient amphitheatre ever built, it held 50,000-80,000 spectators.',
			address: 'Piazza del Colosseo 1', city: 'Rome', country: 'Italy', postalCode: '00184',
			location: { type: 'Point', coordinates: [12.4924, 41.8902] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/de/Colosseo_2020.jpg/640px-Colosseo_2020.jpg',
			contact: { website: 'https://colosseo.it' },
			admission: { isFree: false, price: { adult: 16, child: 0, currency: 'EUR' } },
			amenities: ['restroom', 'audio_guide', 'guided_tour'],
			rating: { average: 4.8, count: 600 }, status: 'active', createdBy: admin._id,
		});

		places.machuPicchu = await Place.create({
			name: 'Machu Picchu', type: 'historical_site',
			description: 'A 15th-century Inca citadel situated on a mountain ridge 2,430 metres above sea level in Peru. The most familiar icon of Inca civilization and a UNESCO World Heritage Site.',
			address: 'Aguas Calientes', city: 'Cusco', country: 'Peru', postalCode: '08680',
			location: { type: 'Point', coordinates: [-72.5450, -13.1631] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/eb/Machu_Picchu%2C_Peru.jpg/640px-Machu_Picchu%2C_Peru.jpg',
			contact: { website: 'https://www.machupicchu.gob.pe' },
			admission: { isFree: false, price: { adult: 152, child: 70, currency: 'PEN' } },
			amenities: ['restroom', 'guided_tour'],
			rating: { average: 4.9, count: 450 }, status: 'active', createdBy: admin._id,
		});

		places.petra = await Place.create({
			name: 'Petra', type: 'historical_site',
			description: "A famous archaeological site in Jordan's southwestern desert. Dating to around 300 B.C., the Rose City was the capital of the Nabataean Kingdom, carved into vibrant rose-red cliffs.",
			address: 'Wadi Musa', city: "Ma'an", country: 'Jordan', postalCode: '71810',
			location: { type: 'Point', coordinates: [35.4444, 30.3285] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/The_Treasury_at_Petra.jpg/480px-The_Treasury_at_Petra.jpg',
			contact: { website: 'https://visitpetra.jo' },
			admission: { isFree: false, price: { adult: 50, child: 25, currency: 'JOD' } },
			amenities: ['restroom', 'guided_tour', 'cafe'],
			rating: { average: 4.9, count: 380 }, status: 'active', createdBy: admin._id,
		});

		places.hagiaSophia = await Place.create({
			name: 'Hagia Sophia', type: 'monument',
			description: "A Late Antique place of worship in Istanbul built in 537 AD. The world's largest cathedral for nearly a thousand years. Famous for its massive dome and Byzantine mosaics.",
			address: 'Sultan Ahmet, Ayasofya Meydani', city: 'Istanbul', country: 'Turkey', postalCode: '34122',
			location: { type: 'Point', coordinates: [28.9801, 41.0086] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/Hagia_Sophia_Mars_2013.jpg/640px-Hagia_Sophia_Mars_2013.jpg',
			contact: { website: 'https://muze.gen.tr/muze-detay/ayasofya' },
			admission: { isFree: false, price: { adult: 25, child: 0, currency: 'EUR' } },
			amenities: ['restroom', 'audio_guide'],
			rating: { average: 4.8, count: 520 }, status: 'active', createdBy: admin._id,
		});

		places.qutubMinar = await Place.create({
			name: 'Qutub Minar', type: 'monument',
			description: 'A 73-metre tall minaret built in 1193, the tallest brick minaret in the world. A UNESCO World Heritage Site and finest example of Indo-Islamic architecture.',
			address: 'Mehrauli', city: 'New Delhi', country: 'India', postalCode: '110030',
			location: { type: 'Point', coordinates: [77.1855, 28.5245] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/05/Qutb_Minar_in_the_day.jpg/480px-Qutb_Minar_in_the_day.jpg',
			contact: { website: 'https://asi.nic.in' },
			admission: { isFree: false, price: { adult: 35, child: 0, currency: 'INR' } },
			amenities: ['restroom', 'guided_tour'],
			rating: { average: 4.5, count: 320 }, status: 'active', createdBy: admin._id,
		});

		places.hawaMahal = await Place.create({
			name: 'Hawa Mahal', type: 'monument',
			description: 'The Palace of Winds, built in 1799 by Maharaja Sawai Pratap Singh. Its 953 small windows (jharokhas) with intricate latticework were designed to allow royal women to observe street life unseen.',
			address: 'Hawa Mahal Rd, Badi Chaupad', city: 'Jaipur', country: 'India', postalCode: '302002',
			location: { type: 'Point', coordinates: [75.8267, 26.9239] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/Hawa_Mahal_on_a_stormy_afternoon.jpg/480px-Hawa_Mahal_on_a_stormy_afternoon.jpg',
			contact: { website: 'https://asi.nic.in' },
			admission: { isFree: false, price: { adult: 50, child: 0, currency: 'INR' } },
			amenities: ['restroom'],
			rating: { average: 4.4, count: 280 }, status: 'active', createdBy: admin._id,
		});

		places.redFort = await Place.create({
			name: 'Red Fort', type: 'monument',
			description: 'A historic red sandstone fort in Old Delhi, built in 1639 by Mughal Emperor Shah Jahan. Served as the main residence of the Mughal emperors for nearly 200 years. UNESCO World Heritage Site.',
			address: 'Netaji Subhash Marg', city: 'New Delhi', country: 'India', postalCode: '110006',
			location: { type: 'Point', coordinates: [77.2410, 28.6562] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2c/Red_Fort_in_Delhi_03-2016.jpg/640px-Red_Fort_in_Delhi_03-2016.jpg',
			contact: { website: 'https://asi.nic.in' },
			admission: { isFree: false, price: { adult: 35, child: 0, currency: 'INR' } },
			amenities: ['restroom', 'guided_tour', 'audio_guide'],
			rating: { average: 4.5, count: 450 }, status: 'active', createdBy: admin._id,
		});

		places.hampi = await Place.create({
			name: 'Group of Monuments at Hampi', type: 'historical_site',
			description: 'Ruins of the Vijayanagara Empire capital, a UNESCO World Heritage Site. Over 1,600 ruins including temples, palaces, market streets spread across a surreal boulder-strewn landscape.',
			address: 'Hampi', city: 'Hampi', country: 'India', postalCode: '583239',
			location: { type: 'Point', coordinates: [76.4601, 15.3350] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/02/Hampi_virupaksha.jpg/640px-Hampi_virupaksha.jpg',
			contact: { website: 'https://hampi.in' },
			admission: { isFree: false, price: { adult: 40, child: 0, currency: 'INR' } },
			amenities: ['restroom', 'guided_tour'],
			rating: { average: 4.7, count: 300 }, status: 'active', createdBy: admin._id,
		});

		places.ajanta = await Place.create({
			name: 'Ajanta Caves', type: 'historical_site',
			description: '30 rock-cut Buddhist cave monuments dating from the 2nd century BCE to about 480 CE. Famous for their exquisite murals that are masterpieces of Buddhist religious art. UNESCO World Heritage Site.',
			address: 'Ajanta Village', city: 'Aurangabad', country: 'India', postalCode: '431117',
			location: { type: 'Point', coordinates: [75.7032, 20.5519] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Ajanta_%2863%29.jpg/640px-Ajanta_%2863%29.jpg',
			contact: { website: 'https://asi.nic.in' },
			admission: { isFree: false, price: { adult: 40, child: 0, currency: 'INR' } },
			amenities: ['restroom', 'guided_tour'],
			rating: { average: 4.8, count: 220 }, status: 'active', createdBy: admin._id,
		});

		places.nationalMuseumDelhi = await Place.create({
			name: 'National Museum, New Delhi', type: 'museum',
			description: 'One of the largest museums in India, with a vast collection of artifacts covering over 5,000 years of Indian cultural heritage including Harappan civilization, Maurya, Gupta, and Mughal periods.',
			address: 'Janpath', city: 'New Delhi', country: 'India', postalCode: '110011',
			location: { type: 'Point', coordinates: [77.2195, 28.6118] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/64/National_Museum%2C_New_Delhi.jpg/640px-National_Museum%2C_New_Delhi.jpg',
			contact: { phone: '+91 11 2301 9272', website: 'https://nationalmuseumindia.gov.in' },
			admission: { isFree: false, price: { adult: 20, child: 0, currency: 'INR' } },
			amenities: ['wifi', 'cafe', 'gift_shop', 'restroom', 'wheelchair_accessible'],
			rating: { average: 4.3, count: 170 }, status: 'active', createdBy: admin._id,
		});

		places.vatican = await Place.create({
			name: 'Vatican Museums', type: 'museum',
			description: "Christian and art museums in Vatican City, displaying works from the immense collection of the Catholic Church. Includes the Sistine Chapel with Michelangelo's ceiling fresco.",
			address: 'Viale Vaticano', city: 'Vatican City', country: 'Vatican City', postalCode: '00120',
			location: { type: 'Point', coordinates: [12.4534, 41.9065] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/Vatican_Museums_Spiral_Staircase_2012.jpg/480px-Vatican_Museums_Spiral_Staircase_2012.jpg',
			contact: { website: 'https://www.museivaticani.va' },
			admission: { isFree: false, price: { adult: 17, child: 8, currency: 'EUR' } },
			amenities: ['wifi', 'cafe', 'gift_shop', 'restroom', 'audio_guide'],
			rating: { average: 4.7, count: 400 }, status: 'active', createdBy: admin._id,
		});

		places.smithsonian = await Place.create({
			name: 'Smithsonian National Museum of Natural History', type: 'museum',
			description: 'A natural history museum on the National Mall in Washington, DC. Part of the Smithsonian Institution, it has a collection of over 146 million specimens. Home to the Hope Diamond.',
			address: '10th St. & Constitution Ave. NW', city: 'Washington, D.C.', country: 'United States', postalCode: '20560',
			location: { type: 'Point', coordinates: [-77.0261, 38.8913] },
			imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/Smithsonian_National_Museum_of_Natural_History.jpg/640px-Smithsonian_National_Museum_of_Natural_History.jpg',
			contact: { website: 'https://naturalhistory.si.edu' },
			admission: { isFree: true },
			amenities: ['wifi', 'cafe', 'gift_shop', 'restroom', 'wheelchair_accessible'],
			rating: { average: 4.6, count: 310 }, status: 'active', createdBy: admin._id,
		});

		// ══════════════════════════════════════════════════
		// ── Artifacts (40+ real-world items) ──
		// ══════════════════════════════════════════════════
		console.log('🗿 Creating artifacts...');

		const artifactData = [
			// ── British Museum ──
			{
				title: 'Rosetta Stone',
				description: 'A granodiorite stele inscribed with a decree issued in Memphis, Egypt in 196 BC. Written in three scripts (hieroglyphic, Demotic, Greek), it was the key to deciphering Egyptian hieroglyphs.',
				originCountry: 'Egypt', era: 'Ptolemaic Period', yearCreated: '196 BC', medium: 'Granodiorite',
				dimensions: { height: 112.3, width: 75.7, depth: 28.4, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/Rosetta_Stone.JPG/440px-Rosetta_Stone.JPG',
				sourceUrl: 'https://en.wikipedia.org/wiki/Rosetta_Stone',
				tags: ['stone', 'inscription', 'egypt', 'hieroglyphics', 'ancient'], category: 'artifact',
				place: { name: 'British Museum', placeId: places.britishMuseum._id, location: places.britishMuseum.location },
				ticketing: { required: false },
				visiting: { hours: '10:00 AM - 5:30 PM', averageDuration: 30 },
				averageRating: 4.8, reviewCount: 45, viewCount: 1200,
			},
			{
				title: 'Elgin Marbles (Parthenon Sculptures)',
				description: 'Classical Greek marble sculptures from the Parthenon on the Acropolis of Athens, created under Phidias (447-432 BC). Among the finest examples of ancient Greek art ever created.',
				originCountry: 'Greece', era: 'Classical Greece', yearCreated: '447-432 BC', medium: 'Marble',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Elgin_Marbles_British_Museum.jpg/640px-Elgin_Marbles_British_Museum.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Elgin_Marbles',
				tags: ['sculpture', 'marble', 'greek', 'parthenon', 'classical'], category: 'sculpture',
				place: { name: 'British Museum', placeId: places.britishMuseum._id, location: places.britishMuseum.location },
				ticketing: { required: false },
				visiting: { hours: '10:00 AM - 5:30 PM', averageDuration: 45 },
				averageRating: 4.6, reviewCount: 38, viewCount: 900,
			},
			{
				title: 'Lewis Chessmen',
				description: '12th-century chess pieces carved from walrus ivory and whale teeth, discovered on the Isle of Lewis, Scotland. Among the most iconic artefacts of the medieval world.',
				originCountry: 'Norway', era: 'Medieval', yearCreated: '1150-1200', medium: 'Walrus ivory, whale teeth',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/Lewis_Chessmen_Overview.jpg/640px-Lewis_Chessmen_Overview.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Lewis_chessmen',
				tags: ['chess', 'ivory', 'medieval', 'viking'], category: 'artifact',
				place: { name: 'British Museum', placeId: places.britishMuseum._id, location: places.britishMuseum.location },
				ticketing: { required: false },
				visiting: { hours: '10:00 AM - 5:30 PM', averageDuration: 20 },
				averageRating: 4.5, reviewCount: 22, viewCount: 600,
			},
			{
				title: 'Sutton Hoo Helmet',
				description: 'An Anglo-Saxon helmet from around 625 AD, discovered in a ship burial at Sutton Hoo, Suffolk. One of the most iconic objects in British archaeology.',
				originCountry: 'England', era: 'Anglo-Saxon', yearCreated: '625 AD', medium: 'Iron, bronze, silver, gold, garnet',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e9/Sutton_Hoo_helmet_2016.png/440px-Sutton_Hoo_helmet_2016.png',
				sourceUrl: 'https://en.wikipedia.org/wiki/Sutton_Hoo_helmet',
				tags: ['helmet', 'anglo-saxon', 'burial', 'iron', 'medieval'], category: 'artifact',
				place: { name: 'British Museum', placeId: places.britishMuseum._id, location: places.britishMuseum.location },
				ticketing: { required: false },
				visiting: { hours: '10:00 AM - 5:30 PM', averageDuration: 15 },
				averageRating: 4.7, reviewCount: 28, viewCount: 750,
			},

			// ── Louvre ──
			{
				title: 'Mona Lisa',
				description: "Half-length portrait by Leonardo da Vinci, considered the most famous painting in the world. Painted 1503-1519, it exemplifies Leonardo's sfumato technique.",
				originCountry: 'Italy', era: 'Renaissance', yearCreated: '1503-1519', artist: 'Leonardo da Vinci',
				medium: 'Oil on poplar panel', dimensions: { height: 77, width: 53, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/ec/Mona_Lisa%2C_by_Leonardo_da_Vinci%2C_from_C2RMF_retouched.jpg/400px-Mona_Lisa%2C_by_Leonardo_da_Vinci%2C_from_C2RMF_retouched.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Mona_Lisa',
				tags: ['painting', 'renaissance', 'leonardo', 'portrait'], category: 'painting',
				place: { name: 'Louvre Museum', placeId: places.louvre._id, location: places.louvre.location },
				ticketing: { required: true, price: { amount: 17, currency: 'EUR' } },
				visiting: { hours: '9:00 AM - 6:00 PM (Closed Tuesdays)', bestTimeToVisit: 'Early morning or late afternoon', averageDuration: 15 },
				averageRating: 4.9, reviewCount: 120, viewCount: 5000,
			},
			{
				title: 'Venus de Milo',
				description: 'Ancient Greek sculpture depicting Aphrodite, created 150-125 BC. Famous for its missing arms, it is one of the most celebrated works of ancient sculpture.',
				originCountry: 'Greece', era: 'Hellenistic', yearCreated: '150-125 BC', medium: 'Parian marble',
				dimensions: { height: 203, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0c/Venus_de_Milo_Louvre_Ma399_n4.jpg/360px-Venus_de_Milo_Louvre_Ma399_n4.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Venus_de_Milo',
				tags: ['sculpture', 'marble', 'greek', 'hellenistic', 'aphrodite'], category: 'sculpture',
				place: { name: 'Louvre Museum', placeId: places.louvre._id, location: places.louvre.location },
				ticketing: { required: true, price: { amount: 17, currency: 'EUR' } },
				visiting: { hours: '9:00 AM - 6:00 PM (Closed Tuesdays)', averageDuration: 20 },
				averageRating: 4.7, reviewCount: 85, viewCount: 3200,
			},
			{
				title: 'Winged Victory of Samothrace',
				description: 'Marble sculpture of Nike, Greek goddess of Victory, c.190 BC. Displayed atop the grand staircase of the Louvre since 1884. One of the greatest masterpieces of Hellenistic sculpture.',
				originCountry: 'Greece', era: 'Hellenistic', yearCreated: '190 BC', medium: 'Parian marble',
				dimensions: { height: 244, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/5/5f/Victoire_de_Samothrace_-_vue_de_trois-quart_gauche%2C_gros_plan_de_la_statue_%28bg_uniformis%C3%A9%29.jpg/420px-Victoire_de_Samothrace.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Winged_Victory_of_Samothrace',
				tags: ['sculpture', 'marble', 'greek', 'hellenistic', 'nike'], category: 'sculpture',
				place: { name: 'Louvre Museum', placeId: places.louvre._id, location: places.louvre.location },
				ticketing: { required: true, price: { amount: 17, currency: 'EUR' } },
				visiting: { hours: '9:00 AM - 6:00 PM (Closed Tuesdays)', averageDuration: 15 },
				averageRating: 4.8, reviewCount: 72, viewCount: 2800,
			},
			{
				title: 'The Wedding at Cana',
				description: 'The largest painting in the Louvre, by Paolo Veronese (1563). Measures 6.77 x 9.94m, depicting the biblical marriage feast where Jesus performed his first miracle.',
				originCountry: 'Italy', era: 'Renaissance', yearCreated: '1563', artist: 'Paolo Veronese',
				medium: 'Oil on canvas', dimensions: { height: 677, width: 994, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/Paolo_Veronese_-_The_Wedding_at_Cana_-_WGA24845.jpg/640px-Paolo_Veronese_-_The_Wedding_at_Cana_-_WGA24845.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/The_Wedding_at_Cana',
				tags: ['painting', 'renaissance', 'biblical', 'veronese'], category: 'painting',
				place: { name: 'Louvre Museum', placeId: places.louvre._id, location: places.louvre.location },
				ticketing: { required: true, price: { amount: 17, currency: 'EUR' } },
				visiting: { hours: '9:00 AM - 6:00 PM (Closed Tuesdays)', averageDuration: 15 },
				averageRating: 4.6, reviewCount: 40, viewCount: 1500,
			},

			// ── Uffizi ──
			{
				title: 'The Birth of Venus',
				description: 'Painted by Botticelli c.1484-1486, depicting the goddess Venus arriving at shore from the sea. One of the most recognised paintings in Western art.',
				originCountry: 'Italy', era: 'Renaissance', yearCreated: '1484-1486', artist: 'Sandro Botticelli',
				medium: 'Tempera on canvas', dimensions: { height: 172.5, width: 278.9, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/Sandro_Botticelli_-_La_nascita_di_Venere_-_Google_Art_Project_-_edited.jpg/600px-Sandro_Botticelli_-_La_nascita_di_Venere_-_Google_Art_Project_-_edited.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/The_Birth_of_Venus',
				tags: ['painting', 'renaissance', 'botticelli', 'venus', 'mythology'], category: 'painting',
				place: { name: 'Uffizi Gallery', placeId: places.uffizi._id, location: places.uffizi.location },
				ticketing: { required: true, price: { amount: 20, currency: 'EUR' } },
				visiting: { hours: '8:15 AM - 6:50 PM (Closed Mondays)', averageDuration: 15 },
				averageRating: 4.8, reviewCount: 65, viewCount: 2100,
			},
			{
				title: 'Primavera (Allegory of Spring)',
				description: 'Large tempera painting by Botticelli (c.1477-1482). One of the most written about and most controversial paintings in the world, depicting a mythological scene of spring.',
				originCountry: 'Italy', era: 'Renaissance', yearCreated: '1477-1482', artist: 'Sandro Botticelli',
				medium: 'Tempera on panel', dimensions: { height: 202, width: 314, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3c/Botticelli-primavera.jpg/600px-Botticelli-primavera.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Primavera_(Botticelli)',
				tags: ['painting', 'renaissance', 'botticelli', 'allegory', 'spring'], category: 'painting',
				place: { name: 'Uffizi Gallery', placeId: places.uffizi._id, location: places.uffizi.location },
				ticketing: { required: true, price: { amount: 20, currency: 'EUR' } },
				visiting: { hours: '8:15 AM - 6:50 PM (Closed Mondays)', averageDuration: 15 },
				averageRating: 4.7, reviewCount: 50, viewCount: 1800,
			},

			// ── Grand Egyptian Museum ──
			{
				title: 'Mask of Tutankhamun',
				description: 'The gold funerary mask of pharaoh Tutankhamun, made of 11 kg solid gold inlaid with lapis lazuli, obsidian, turquoise, and glass. Discovered by Howard Carter in 1925.',
				originCountry: 'Egypt', era: 'New Kingdom', yearCreated: '1323 BC',
				medium: 'Gold, lapis lazuli, obsidian, turquoise',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/27/CairoEgMuseumTaworworworworworworwor.jpg/420px-CairoEgMuseumTaworworworworworworwor.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Mask_of_Tutankhamun',
				tags: ['gold', 'mask', 'pharaoh', 'tutankhamun', 'egyptian'], category: 'artifact',
				place: { name: 'Grand Egyptian Museum', placeId: places.egyptian._id, location: places.egyptian.location },
				ticketing: { required: true, price: { amount: 600, currency: 'EGP' } },
				visiting: { hours: '9:00 AM - 5:00 PM', averageDuration: 20 },
				averageRating: 4.9, reviewCount: 95, viewCount: 4200,
			},
			{
				title: 'Bust of Nefertiti (Replica)',
				description: "A replica of the famous 3,300-year-old bust of Queen Nefertiti. The original is in Berlin's Neues Museum; this replica showcases the beauty of ancient Egyptian artistry.",
				originCountry: 'Egypt', era: 'Amarna Period', yearCreated: '1345 BC', artist: 'Thutmose (attributed)',
				medium: 'Painted limestone',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Nofretete_Neues_Museum.jpg/440px-Nofretete_Neues_Museum.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Nefertiti_Bust',
				tags: ['bust', 'egyptian', 'queen', 'limestone', 'portrait'], category: 'sculpture',
				place: { name: 'Grand Egyptian Museum', placeId: places.egyptian._id, location: places.egyptian.location },
				ticketing: { required: true, price: { amount: 600, currency: 'EGP' } },
				visiting: { hours: '9:00 AM - 5:00 PM', averageDuration: 15 },
				averageRating: 4.5, reviewCount: 35, viewCount: 1100,
			},

			// ── Metropolitan Museum of Art ──
			{
				title: 'Temple of Dendur',
				description: 'An ancient Egyptian temple from 15 BC given to the US by Egypt in 1965. Built under Roman Emperor Augustus, displayed in a massive glass-walled gallery at The Met.',
				originCountry: 'Egypt', era: 'Roman Period', yearCreated: '15 BC', medium: 'Aeolian sandstone',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1f/Temple_of_Dendur-_Metropolitan_Museum_of_Art.jpg/640px-Temple_of_Dendur-_Metropolitan_Museum_of_Art.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Temple_of_Dendur',
				tags: ['temple', 'egyptian', 'sandstone', 'ancient'], category: 'architecture',
				place: { name: 'The Metropolitan Museum of Art', placeId: places.met._id, location: places.met.location },
				ticketing: { required: true, price: { amount: 30, currency: 'USD' } },
				visiting: { hours: '10:00 AM - 5:30 PM (Fri/Sat until 9 PM)', averageDuration: 30 },
				averageRating: 4.7, reviewCount: 55, viewCount: 1500,
			},
			{
				title: 'Washington Crossing the Delaware',
				description: "1851 oil-on-canvas by Emanuel Leutze, commemorating General Washington's crossing on December 25-26, 1776. One of the most iconic paintings in American art.",
				originCountry: 'Germany/United States', era: 'Romanticism', yearCreated: '1851', artist: 'Emanuel Leutze',
				medium: 'Oil on canvas', dimensions: { height: 378.5, width: 647.7, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/95/Washington_Crossing_the_Delaware_by_Emanuel_Leutze%2C_MMA-NYC%2C_1851.jpg/600px-Washington_Crossing_the_Delaware_by_Emanuel_Leutze%2C_MMA-NYC%2C_1851.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Washington_Crossing_the_Delaware_(1851_painting)',
				tags: ['painting', 'american', 'revolution', 'romanticism'], category: 'painting',
				place: { name: 'The Metropolitan Museum of Art', placeId: places.met._id, location: places.met.location },
				ticketing: { required: true, price: { amount: 30, currency: 'USD' } },
				visiting: { hours: '10:00 AM - 5:30 PM', averageDuration: 15 },
				averageRating: 4.6, reviewCount: 42, viewCount: 1100,
			},
			{
				title: 'The Great Wave off Kanagawa',
				description: 'Woodblock print by Hokusai (1831), part of Thirty-six Views of Mount Fuji. The most recognised work of Japanese art in the world.',
				originCountry: 'Japan', era: 'Edo Period', yearCreated: '1831', artist: 'Katsushika Hokusai',
				medium: 'Woodblock print (nishiki-e)', dimensions: { height: 25.7, width: 37.9, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Tsunami_by_hokusai_19th_century.jpg/640px-Tsunami_by_hokusai_19th_century.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/The_Great_Wave_off_Kanagawa',
				tags: ['print', 'japanese', 'ukiyo-e', 'wave', 'hokusai'], category: 'painting',
				place: { name: 'The Metropolitan Museum of Art', placeId: places.met._id, location: places.met.location },
				ticketing: { required: true, price: { amount: 30, currency: 'USD' } },
				visiting: { hours: '10:00 AM - 5:30 PM', averageDuration: 10 },
				averageRating: 4.9, reviewCount: 88, viewCount: 3800,
			},

			// ── Taj Mahal ──
			{
				title: 'Taj Mahal Main Mausoleum',
				description: 'Ivory-white marble mausoleum commissioned by Mughal Emperor Shah Jahan for his wife Mumtaz Mahal. Built 1632-1653 with intricate pietra dura inlay of 28 precious stones.',
				originCountry: 'India', era: 'Mughal Empire', yearCreated: '1632-1653',
				medium: 'White Makrana marble, precious stones',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Taj_Mahal_%28Edited%29.jpeg/640px-Taj_Mahal_%28Edited%29.jpeg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Taj_Mahal',
				tags: ['architecture', 'marble', 'mughal', 'mausoleum', 'wonder'], category: 'architecture',
				place: { name: 'Taj Mahal', placeId: places.tajMahal._id, location: places.tajMahal.location },
				ticketing: { required: true, price: { amount: 1100, currency: 'INR' } },
				visiting: { hours: '6:00 AM - 6:30 PM (Closed Fridays)', bestTimeToVisit: 'Sunrise or sunset', averageDuration: 120 },
				averageRating: 4.9, reviewCount: 200, viewCount: 8000,
			},

			// ── Kinkaku-ji ──
			{
				title: 'Kinkaku-ji Golden Pavilion',
				description: 'Three-story Zen Buddhist temple covered in pure gold leaf. Originally built 1397, burned down in 1950 by a monk, rebuilt 1955. Surrounded by a pond garden reflecting the golden structure.',
				originCountry: 'Japan', era: 'Muromachi Period', yearCreated: '1397 (rebuilt 1955)',
				medium: 'Wood, gold leaf',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Kinkaku3402CBcropped.jpg/640px-Kinkaku3402CBcropped.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Kinkaku-ji',
				tags: ['temple', 'gold', 'japanese', 'zen', 'buddhist'], category: 'architecture',
				place: { name: 'Kinkaku-ji (Golden Pavilion)', placeId: places.kinkakuji._id, location: places.kinkakuji.location },
				ticketing: { required: true, price: { amount: 500, currency: 'JPY' } },
				visiting: { hours: '9:00 AM - 5:00 PM', bestTimeToVisit: 'Morning for reflections', averageDuration: 60 },
				averageRating: 4.8, reviewCount: 110, viewCount: 3500,
			},

			// ── Acropolis ──
			{
				title: 'The Parthenon',
				description: 'Former temple on the Athenian Acropolis, dedicated to Athena (447-432 BC). The most important surviving example of Classical Greek architecture.',
				originCountry: 'Greece', era: 'Classical Greece', yearCreated: '447-432 BC',
				medium: 'Pentelic marble',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/da/The_Parthenon_in_Athens.jpg/640px-The_Parthenon_in_Athens.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Parthenon',
				tags: ['temple', 'marble', 'greek', 'classical', 'architecture'], category: 'architecture',
				place: { name: 'Acropolis of Athens', placeId: places.acropolis._id, location: places.acropolis.location },
				ticketing: { required: true, price: { amount: 20, currency: 'EUR' } },
				visiting: { hours: '8:00 AM - 8:00 PM', averageDuration: 45 },
				averageRating: 4.9, reviewCount: 180, viewCount: 5000,
			},
			{
				title: 'Caryatids of the Erechtheion',
				description: 'Six female figures serving as columns in the porch of the Erechtheion. Created 421-406 BC, masterpieces of Classical Greek art.',
				originCountry: 'Greece', era: 'Classical Greece', yearCreated: '421-406 BC', medium: 'Pentelic marble',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/7/7c/Athena_Erechtheion_Caryatid.jpg/400px-Athena_Erechtheion_Caryatid.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Caryatid',
				tags: ['sculpture', 'marble', 'greek', 'classical', 'caryatid'], category: 'sculpture',
				place: { name: 'Acropolis of Athens', placeId: places.acropolis._id, location: places.acropolis.location },
				ticketing: { required: true, price: { amount: 20, currency: 'EUR' } },
				visiting: { hours: '8:00 AM - 8:00 PM', averageDuration: 20 },
				averageRating: 4.7, reviewCount: 60, viewCount: 1800,
			},

			// ── Colosseum ──
			{
				title: 'Colosseum Hypogeum',
				description: 'The vast underground network beneath the Colosseum arena — tunnels, cages and mechanical lifts used to stage elaborate productions with gladiators and wild animals.',
				originCountry: 'Italy', era: 'Roman Empire', yearCreated: '80 AD',
				medium: 'Travertine limestone, tuff, brick',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/de/Colosseo_2020.jpg/640px-Colosseo_2020.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Colosseum',
				tags: ['architecture', 'roman', 'arena', 'amphitheatre', 'ancient'], category: 'architecture',
				place: { name: 'Colosseum', placeId: places.colosseum._id, location: places.colosseum.location },
				ticketing: { required: true, price: { amount: 16, currency: 'EUR' } },
				visiting: { hours: '9:00 AM - 7:00 PM', averageDuration: 90 },
				averageRating: 4.8, reviewCount: 150, viewCount: 6000,
			},

			// ── Petra ──
			{
				title: 'Al-Khazneh (The Treasury)',
				description: "The most famous facade at Petra, carved into rose-red sandstone cliff in the 1st century BC. Originally built as a mausoleum for Nabataean King Aretas IV.",
				originCountry: 'Jordan', era: 'Nabataean Kingdom', yearCreated: '1st century BC',
				medium: 'Sandstone (rock-cut)',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/The_Treasury_at_Petra.jpg/480px-The_Treasury_at_Petra.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Al-Khazneh',
				tags: ['architecture', 'rock-cut', 'nabataean', 'rose-city'], category: 'architecture',
				place: { name: 'Petra', placeId: places.petra._id, location: places.petra.location },
				ticketing: { required: true, price: { amount: 50, currency: 'JOD' } },
				visiting: { hours: '6:00 AM - 6:00 PM', averageDuration: 180 },
				averageRating: 4.9, reviewCount: 120, viewCount: 4500,
			},

			// ── Hagia Sophia ──
			{
				title: 'Deesis Mosaic',
				description: 'A 13th-century Byzantine mosaic in Hagia Sophia depicting Christ flanked by the Virgin Mary and John the Baptist. Considered one of the finest examples of Byzantine art.',
				originCountry: 'Turkey', era: 'Byzantine', yearCreated: '1261',
				medium: 'Glass and gold tesserae',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2c/Deesis_mosaic_Hagia_Sophia.jpg/640px-Deesis_mosaic_Hagia_Sophia.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/De%C3%ABsis',
				tags: ['mosaic', 'byzantine', 'christian', 'gold'], category: 'artifact',
				place: { name: 'Hagia Sophia', placeId: places.hagiaSophia._id, location: places.hagiaSophia.location },
				ticketing: { required: true, price: { amount: 25, currency: 'EUR' } },
				visiting: { hours: '9:00 AM - 7:00 PM', averageDuration: 60 },
				averageRating: 4.7, reviewCount: 65, viewCount: 2200,
			},

			// ── Vatican Museums ──
			{
				title: 'Sistine Chapel Ceiling',
				description: "Michelangelo's fresco on the ceiling of the Sistine Chapel, painted 1508-1512. Contains the iconic Creation of Adam, one of the most replicated religious images in history.",
				originCountry: 'Italy', era: 'High Renaissance', yearCreated: '1508-1512', artist: 'Michelangelo',
				medium: 'Fresco', dimensions: { height: 1310, width: 4093, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b4/CAPPELLA_SISTINA_Ceiling.jpg/640px-CAPPELLA_SISTINA_Ceiling.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Sistine_Chapel_ceiling',
				tags: ['fresco', 'renaissance', 'michelangelo', 'biblical', 'vatican'], category: 'painting',
				place: { name: 'Vatican Museums', placeId: places.vatican._id, location: places.vatican.location },
				ticketing: { required: true, price: { amount: 17, currency: 'EUR' } },
				visiting: { hours: '8:00 AM - 6:00 PM (Closed Sundays)', averageDuration: 45 },
				averageRating: 4.9, reviewCount: 250, viewCount: 10000,
			},
			{
				title: 'Laocoon and His Sons',
				description: 'A marble sculpture showing the Trojan priest Laocoon and his sons attacked by sea serpents. Created c.40-30 BC, rediscovered in Rome in 1506. A masterwork of Hellenistic art.',
				originCountry: 'Greece/Rome', era: 'Hellenistic', yearCreated: '40-30 BC',
				medium: 'White marble', dimensions: { height: 208, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/17/Laocoon_Pio-Clementino_Inv1059-1064-1067.jpg/460px-Laocoon_Pio-Clementino_Inv1059-1064-1067.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Laoco%C3%B6n_and_His_Sons',
				tags: ['sculpture', 'marble', 'hellenistic', 'mythology'], category: 'sculpture',
				place: { name: 'Vatican Museums', placeId: places.vatican._id, location: places.vatican.location },
				ticketing: { required: true, price: { amount: 17, currency: 'EUR' } },
				visiting: { hours: '8:00 AM - 6:00 PM (Closed Sundays)', averageDuration: 20 },
				averageRating: 4.8, reviewCount: 90, viewCount: 3200,
			},

			// ── Indian Heritage Artifacts ──
			{
				title: 'Qutub Minar Tower',
				description: 'A 73-metre tall minaret built in 1193 by Qutb al-Din Aibak. The tallest brick minaret in the world, with intricate carvings and Quranic verses. Five distinct storeys.',
				originCountry: 'India', era: 'Delhi Sultanate', yearCreated: '1193-1368',
				medium: 'Red sandstone, marble',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/05/Qutb_Minar_in_the_day.jpg/480px-Qutb_Minar_in_the_day.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Qutb_Minar',
				tags: ['architecture', 'islamic', 'minaret', 'delhi', 'sandstone'], category: 'architecture',
				place: { name: 'Qutub Minar', placeId: places.qutubMinar._id, location: places.qutubMinar.location },
				ticketing: { required: true, price: { amount: 35, currency: 'INR' } },
				visiting: { hours: '7:00 AM - 5:00 PM', averageDuration: 60 },
				averageRating: 4.6, reviewCount: 80, viewCount: 2400,
			},
			{
				title: 'Iron Pillar of Delhi',
				description: 'A 7-metre wrought iron pillar from c. 402 AD in the Qutb complex. Famous for its resistance to rust over 1,600 years — a testament to ancient Indian metallurgy.',
				originCountry: 'India', era: 'Gupta Empire', yearCreated: '402 AD',
				medium: 'Wrought iron',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0c/Iron-pillar.jpg/440px-Iron-pillar.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Iron_pillar_of_Delhi',
				tags: ['iron', 'pillar', 'gupta', 'metallurgy', 'ancient'], category: 'artifact',
				place: { name: 'Qutub Minar', placeId: places.qutubMinar._id, location: places.qutubMinar.location },
				ticketing: { required: true, price: { amount: 35, currency: 'INR' } },
				visiting: { hours: '7:00 AM - 5:00 PM', averageDuration: 15 },
				averageRating: 4.5, reviewCount: 55, viewCount: 1800,
			},
			{
				title: 'Hawa Mahal Palace Facade',
				description: 'The ornate facade of the Palace of Winds with 953 small windows (jharokhas), built in 1799. The honeycomb structure allowed air circulation and let royal women observe street life.',
				originCountry: 'India', era: 'Rajput', yearCreated: '1799',
				medium: 'Red and pink sandstone',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/Hawa_Mahal_on_a_stormy_afternoon.jpg/480px-Hawa_Mahal_on_a_stormy_afternoon.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Hawa_Mahal',
				tags: ['architecture', 'rajput', 'palace', 'sandstone', 'jaipur'], category: 'architecture',
				place: { name: 'Hawa Mahal', placeId: places.hawaMahal._id, location: places.hawaMahal.location },
				ticketing: { required: true, price: { amount: 50, currency: 'INR' } },
				visiting: { hours: '9:00 AM - 4:30 PM', averageDuration: 45 },
				averageRating: 4.5, reviewCount: 70, viewCount: 2000,
			},
			{
				title: 'Diwan-i-Khas (Hall of Private Audience)',
				description: 'The Hall of Private Audience in Red Fort, where the Mughal emperor received courtiers. Once housed the Peacock Throne. Inscribed: "If there be Paradise on Earth, it is this."',
				originCountry: 'India', era: 'Mughal Empire', yearCreated: '1648',
				medium: 'White marble, precious stones',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2c/Red_Fort_in_Delhi_03-2016.jpg/640px-Red_Fort_in_Delhi_03-2016.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Diwan-i-Khas_(Red_Fort)',
				tags: ['architecture', 'mughal', 'marble', 'delhi', 'palace'], category: 'architecture',
				place: { name: 'Red Fort', placeId: places.redFort._id, location: places.redFort.location },
				ticketing: { required: true, price: { amount: 35, currency: 'INR' } },
				visiting: { hours: '9:30 AM - 4:30 PM (Closed Mondays)', averageDuration: 90 },
				averageRating: 4.6, reviewCount: 65, viewCount: 1900,
			},
			{
				title: 'Stone Chariot of Hampi',
				description: 'An ornamental stone chariot at the Vittala Temple complex in Hampi, the emblem of Karnataka tourism. Built in the 15th century, it represents Garuda, vehicle of Lord Vishnu.',
				originCountry: 'India', era: 'Vijayanagara Empire', yearCreated: '15th century',
				medium: 'Granite',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/6/69/Hampi_Stone_Chariot.jpg/640px-Hampi_Stone_Chariot.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Stone_chariot,_Hampi',
				tags: ['sculpture', 'chariot', 'temple', 'vijayanagara', 'hampi'], category: 'sculpture',
				place: { name: 'Group of Monuments at Hampi', placeId: places.hampi._id, location: places.hampi.location },
				ticketing: { required: true, price: { amount: 40, currency: 'INR' } },
				visiting: { hours: '6:00 AM - 6:00 PM', averageDuration: 120 },
				averageRating: 4.7, reviewCount: 45, viewCount: 1600,
			},
			{
				title: 'Ajanta Cave 1 Murals — Bodhisattva Padmapani',
				description: 'Exquisite 5th-century Buddhist murals depicting the life of Buddha and Jataka tales. The Bodhisattva Padmapani painting is one of the finest surviving examples of ancient Indian art.',
				originCountry: 'India', era: 'Gupta/Vakataka', yearCreated: '5th century CE',
				medium: 'Fresco (egg tempera on dry plaster)',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/41/Ajanta_%2863%29.jpg/640px-Ajanta_%2863%29.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Ajanta_Caves',
				tags: ['painting', 'buddhist', 'mural', 'fresco', 'cave'], category: 'painting',
				place: { name: 'Ajanta Caves', placeId: places.ajanta._id, location: places.ajanta.location },
				ticketing: { required: true, price: { amount: 40, currency: 'INR' } },
				visiting: { hours: '9:00 AM - 5:30 PM (Closed Mondays)', averageDuration: 150 },
				averageRating: 4.8, reviewCount: 55, viewCount: 2000,
			},
			{
				title: 'Dancing Girl of Mohenjo-daro',
				description: 'A 4,500-year-old bronze statuette from the Indus Valley Civilization (c.2500 BC). Only 10.5 cm tall, it depicts a girl in a naturalistic pose, showcasing advanced lost-wax casting.',
				originCountry: 'India/Pakistan', era: 'Indus Valley Civilization', yearCreated: '2500 BC',
				medium: 'Bronze (lost-wax casting)', dimensions: { height: 10.5, unit: 'cm' },
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/0b/Dancing_Girl_of_Mohenjo-daro.jpg/440px-Dancing_Girl_of_Mohenjo-daro.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Dancing_Girl_(Mohenjo-daro)',
				tags: ['bronze', 'sculpture', 'indus-valley', 'ancient', 'harappan'], category: 'sculpture',
				place: { name: 'National Museum, New Delhi', placeId: places.nationalMuseumDelhi._id, location: places.nationalMuseumDelhi.location },
				ticketing: { required: true, price: { amount: 20, currency: 'INR' } },
				visiting: { hours: '10:00 AM - 6:00 PM (Closed Mondays)', averageDuration: 15 },
				averageRating: 4.7, reviewCount: 40, viewCount: 1500,
			},
			{
				title: 'Nataraja — Shiva as Lord of Dance',
				description: 'An 11th-century Chola bronze depicting Shiva performing the cosmic dance Tandava. This iconic form represents the rhythm of the universe — creation, preservation, and dissolution.',
				originCountry: 'India', era: 'Chola Dynasty', yearCreated: '11th century CE',
				medium: 'Bronze',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Shiva_as_the_Lord_of_Dance_LACMA_edit.jpg/440px-Shiva_as_the_Lord_of_Dance_LACMA_edit.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Nataraja',
				tags: ['bronze', 'sculpture', 'hindu', 'shiva', 'chola', 'dance'], category: 'sculpture',
				place: { name: 'National Museum, New Delhi', placeId: places.nationalMuseumDelhi._id, location: places.nationalMuseumDelhi.location },
				ticketing: { required: true, price: { amount: 20, currency: 'INR' } },
				visiting: { hours: '10:00 AM - 6:00 PM (Closed Mondays)', averageDuration: 10 },
				averageRating: 4.8, reviewCount: 50, viewCount: 1700,
			},

			// ── Machu Picchu ──
			{
				title: 'Intihuatana Stone',
				description: "A ritual stone carved by the Incas at Machu Picchu, believed to have been designed as an astronomical clock or calendar. The name means 'Hitching Post of the Sun' in Quechua.",
				originCountry: 'Peru', era: 'Inca Empire', yearCreated: '15th century',
				medium: 'Granite',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/eb/Machu_Picchu%2C_Peru.jpg/640px-Machu_Picchu%2C_Peru.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Intihuatana',
				tags: ['stone', 'inca', 'astronomy', 'ritual', 'ancient'], category: 'artifact',
				place: { name: 'Machu Picchu', placeId: places.machuPicchu._id, location: places.machuPicchu.location },
				ticketing: { required: true, price: { amount: 152, currency: 'PEN' } },
				visiting: { hours: '6:00 AM - 5:30 PM', averageDuration: 240 },
				averageRating: 4.7, reviewCount: 75, viewCount: 3000,
			},

			// ── Smithsonian ──
			{
				title: 'Hope Diamond',
				description: 'A 45.52-carat deep-blue diamond, one of the most famous jewels in the world. Mined in India in the 17th century, it has a storied history involving French royalty and rumoured curses.',
				originCountry: 'India', era: '17th century', yearCreated: '~1666 (cut)',
				medium: 'Blue diamond',
				imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/The_Hope_Diamond_-_SIA.jpg/440px-The_Hope_Diamond_-_SIA.jpg',
				sourceUrl: 'https://en.wikipedia.org/wiki/Hope_Diamond',
				tags: ['diamond', 'gem', 'jewelry', 'india', 'french'], category: 'artifact',
				place: { name: 'Smithsonian National Museum of Natural History', placeId: places.smithsonian._id, location: places.smithsonian.location },
				ticketing: { required: false },
				visiting: { hours: '10:00 AM - 5:30 PM', averageDuration: 15 },
				averageRating: 4.8, reviewCount: 110, viewCount: 4000,
			},
		];

		// ── Create artifacts ──
		const artifacts = await Artifact.create(
			artifactData.map((a) => ({
				...a,
				status: 'published',
				createdBy: admin._id,
				approvedBy: admin._id,
				approvedAt: new Date(),
			}))
		);

		// ── Link artifacts back to places ──
		for (const [, place] of Object.entries(places)) {
			const placeArtifacts = artifacts.filter((a) => String(a.place?.placeId) === String(place._id));
			if (placeArtifacts.length > 0) {
				place.artifacts = placeArtifacts.map((a) => a._id);
				await place.save();
			}
		}

		// ── Reviews ──
		console.log('⭐ Creating sample reviews...');
		await Review.create([
			{ artifact: artifacts[0]._id, user: demoUser._id, targetType: 'artifact', rating: 5, content: 'The Rosetta Stone is breathtaking. Hard to believe it unlocked an entire civilisation\'s writing.', status: 'approved' },
			{ artifact: artifacts[4]._id, user: demoUser._id, targetType: 'artifact', rating: 5, content: 'Seeing the Mona Lisa in person was a dream come true. Smaller than expected but mesmerizing.', status: 'approved' },
			{ artifact: artifacts[8]._id, user: demoUser._id, targetType: 'artifact', rating: 5, content: "Botticelli's Birth of Venus is breathtaking in person. The colours are incredibly vivid.", status: 'approved' },
			{ artifact: artifacts[16]._id, user: demoUser._id, targetType: 'artifact', rating: 5, content: 'The Taj Mahal at sunrise is an experience beyond words. Pure poetry in marble.', status: 'approved' },
			{ artifact: artifacts[22]._id, user: demoUser._id, targetType: 'artifact', rating: 5, content: "The Sistine Chapel is overwhelming. Michelangelo's genius is beyond comprehension.", status: 'approved' },
			{ artifact: artifacts[30]._id, user: demoUser._id, targetType: 'artifact', rating: 5, content: 'The Dancing Girl is tiny but powerful. 4,500 years of craftsmanship staring right at you.', status: 'approved' },
			{ artifact: artifacts[33]._id, user: demoUser._id, targetType: 'artifact', rating: 5, content: 'The Hope Diamond is absolutely stunning. Its deep blue hue is unlike anything I\'ve ever seen.', status: 'approved' },
		]);

		console.log('✅ Seed data created successfully!');
		console.log('\n📊 Summary:');
		console.log(`   Users: ${await User.countDocuments()}`);
		console.log(`   Places: ${await Place.countDocuments()}`);
		console.log(`   Artifacts: ${await Artifact.countDocuments()}`);
		console.log(`   Reviews: ${await Review.countDocuments()}`);
		console.log('\n🔐 Login credentials:');
		console.log('   Admin: admin@tripee.com / admin123');
		console.log('   Demo:  demo@tripee.com / demo123');

		process.exit(0);
	} catch (error) {
		console.error('❌ Seed error:', error);
		process.exit(1);
	}
};

seedData();
