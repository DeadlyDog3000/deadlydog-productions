// What people say to each other in the street, in a bubble over whoever is speaking. Only those near enough to overhear are given words.
// A talk is a list of lines said in turn, the first speaker first. It may name {a} (who began) and {b} (the other).
const W = {      // when a talk can happen: c is what is going on, a and b the two people
  any: () => true, brolly: c => c.wet > 0.25 && c.season !== 6 && c.year < 1775, brolly2: c => c.wet > 0.25 && c.season !== 6 && c.year >= 1790, spring: c => c.season <= 1, summer: c => c.season === 2 || c.season === 3, harvest: c => c.season === 4, winter: c => c.season >= 5, snow: c => c.season === 6, rain: c => c.wet > 0.25 && c.season !== 6, morning: c => c.day < 0.2, evening: c => c.day > 0.5 && c.day < 0.72, night: c => c.day > 0.74,
  hungry: c => c.hungry, idle: c => c.idle > 0.06, low: c => c.mood < 40, high: c => c.mood > 66, raid: c => c.raid, plague: c => c.plague, fire: c => c.fire, taxed: c => c.tax >= 2, thieves: c => c.crime > 0.12,
  church: c => c.has("church"), market: c => c.has("market"), inn: c => c.has("inn"), school: c => c.has("school"), well: c => c.has("well"), works: c => c.has("factory"), gas: c => c.has("gasworks"), rail: c => c.has("station"), park: c => c.has("garden"), quay: c => c.has("quay"), building: c => c.building, wall: c => c.has("wall"), press: c => c.has("press"), arc: c => c.has("powerhouse"), voting: c => !!c.vote, votedout: c => !!c.vote?.out, lines: c => c.lines > 0,
  early: c => c.year < 1750, mid: c => c.year >= 1750 && c.year < 1830, late: c => c.year >= 1830,
  couple: (c, a, b) => a.m === b.id, strangers: (c, a, b) => c.year - Math.min(c.year, Math.max(a.a || 0, b.a || 0)) < 2 && c.year > 1684, kin: (c, a, b) => a.pa === b.id || a.ma === b.id || b.pa === a.id || b.ma === a.id,
  worker: (c, a) => !!a.j, jobless: (c, a) => a.ta === "out of work", jobless2: (c, a, b) => b.ta === "out of work", mates: (c, a, b) => a.j && a.j === b.j, duo: (c, a, b) => a.j && a.j === b.j && (a.m === b.id || a.pa === b.id || a.ma === b.id || b.pa === a.id || b.ma === a.id), far: (c, a) => a.far > 7, poor: (c, a) => (a.w ?? 1) === 0, rich: (c, a) => (a.w ?? 1) >= 3, old: (c, a) => a.age > 62, young: (c, a, b) => a.age < 26 && b.age < 26, court: (c, a, b) => a.x !== b.x && !a.m && !b.m && a.age > 17 && b.age > 17 && a.age < 36 && b.age < 36, parent: (c, a) => a.kids, smoke: (c, a) => a.foul > 4,
  stall: c => c.at === "market", tap: c => c.at === "inn", bucket: c => c.at === "well", walk: c => c.at === "garden",
};
const NY = (a, b) => c => c.city === "newyork" && c.year >= a && c.year < b;
const T = [      // when, how likely against the others, then the lines
  ["any", 2, "Morning, {b}.|And to you, {a}. You're out early.|Couldn't sleep. The dog couldn't either.", "morning"],
  ["any", 1, "Lend me your ladder.|What happened to yours?|It's holding up the shed."],
  ["any", 1, "You've a button gone.|I've had a button gone since Easter.|I've noticed since Easter."],
  ["any", 1, "What's in the basket?|Eggs.|How many?|Fewer every time somebody asks."],
  ["any", 1, "My mother says it will be a hard winter.|She says that every year.|And every year there's a winter."],
  ["any", 1, "Is it true you can read?|Some words.|Which ones?|The short ones, mostly."],
  ["any", 1, "That's a fine pig you have.|He knows it, too.|Pity. It never ends well for the proud ones."],
  ["any", 1, "I dreamed I was rich.|What did you buy?|I woke before I got to the shop."],
  ["any", 1, "Your chimney smokes.|It's a chimney.|Into my window, {b}."],
  ["any", 1, "Have you a minute?|I've a whole life, they tell me.|A minute will do."],
  ["any", 1, "Who's the new family by the corner?|She's from upriver. Nobody knows where he's from.|Then we'll know by Sunday."],
  ["any", 1, "You were singing yesterday.|I was happy.|Be happy more quietly."],
  ["any", 1, "How old is your father now?|He says seventy. The parish book says more.|And how does he feel?|A hundred, on stairs."],
  ["any", 1, "My boy wants to be a soldier.|Mine wants to be a horse.|Yours has the better plan."],
  ["any", 1, "Did you ever get that cart wheel mended?|I got it explained to me.|By the wheelwright?|At length."],
  ["any", 1, "I've lost my spectacles.|They're on your head, {a}.|So that's why the sky looked close."],
  ["any", 1, "What do you make of the new mayor?|He nods a great deal.|At what?|Whoever spoke last."],
  ["any", 1, "Is your sister still not speaking to you?|Not a word.|What did you do?|If I knew, she'd be speaking to me."],
  ["morning", 2, "The bread's not out yet.|The baker overslept.|Then so has the whole street."],
  ["evening", 2, "Long day.|They're all the same length, {a}.|Not from the inside."],
  ["inn", 2, "Coming for one at the inn?|Just the one.|You said that at your wedding.", "evening"],
  ["night", 2, "You're out late.|So are you.|I'm minding my own business.|Then mind it nearer home."],
  ["brolly", 4, "What's that she's carrying?|A roof on a stick.|Whatever next."], ["brolly", 3, "A grown man with an umbrella.|He's dry, though.|He's dry, yes."], ["brolly2", 4, "That's my umbrella.|It was by the door.|My door."], ["brolly2", 3, "You said it wouldn't rain.|I said take the umbrella.|You said it after."],
  ["rain", 2, "It'll clear by noon.|You said that yesterday.|And it did, by a noon."],
  ["rain", 2, "My roof has found a new place to leak.|Where?|Over the bed, naturally."],
  ["snow", 2, "The pump's frozen.|Pour a kettle over it.|The kettle's water comes from the pump."],
  ["winter", 2, "How's your woodpile?|Shorter than the winter.|Burn the chairs last. You'll want to sit."],
  ["spring", 2, "The storks are back.|Then it's spring.|Tell that to my feet."],
  ["spring", 1, "Planting yet?|Next week, if it dries.|You said that last week.|And it didn't dry."],
  ["summer", 1, "Hot.|It is.|That's all I had to say."],
  ["summer", 2, "The river's low.|You can see the old cart in it again.|So that's where grandfather left it."],
  ["harvest", 2, "How's the rye?|Standing, which is more than I am.|Two more days.|Two more backs, you mean."],
  ["hungry", 3, "What's for supper?|Yesterday's soup, with more water.|And tomorrow?|More water."],
  ["idle", 2, "Any work your way?|If there were, I'd not be standing here.|Then we'll stand together."],
  ["low", 2, "I've half a mind to leave.|Where to?|Anywhere they haven't heard of this place."],
  ["high", 2, "I've no complaints.|None?|Give me a minute. I'll think of one."],
  ["taxed", 2, "The collector came by.|What did he take?|My good mood, mostly."],
  ["thieves", 2, "Somebody tried my shutters last night.|What did they get?|A fright. My wife was behind them."],
  ["church", 1, "Long sermon on Sunday.|I counted the roof beams twice.|How many?|Forty. Forty-one the second time."],
  ["market", 1, "What are onions today?|Dearer than yesterday.|And yesterday?|Dearer than they're worth."],
  ["school", 1, "The schoolmaster says my boy is quick.|Quick at what?|Getting out of the door, chiefly."],
  ["well", 1, "This rope wants replacing.|It's wanted replacing since my mother's time.|Then it's a good rope.", "bucket"],
  ["works", 2, "The six o'clock hooter again.|I was up before it.|Nobody's up before it."],
  ["gas", 2, "They've lit the lamps in our street.|How is it?|I can see what I've been stepping in."],
  ["arc", 2, "It's like noon out there at midnight.|My hens have stopped sleeping.|And laying?|Twice as many. They look terrible."],
  ["arc", 2, "Don't touch the wire, {b}.|What wire?|That's what the last fellow said."],
  ["voting", 2, "Who did you vote for?|It's a secret ballot.|So who?|Him. Don't tell my brother."],
  ["voting", 1, "They promised us something at the last vote.|What was it?|That's what I'd like to ask them."],
  ["votedout", 3, "The new council's had an idea.|Another one?|This one's got a committee."],
  ["lines", 2, "I went on the excursion.|What was it like?|A field, very fast."],
  ["lines", 2, "Oranges in January now.|From where?|From the train."],
  ["rail", 2, "Have you been on the train yet?|My hat has.|Your hat?|It went on without me."],
  ["park", 1, "They've planted roses in the gardens.|Who's to weed them?|That's the town's business.|Nobody, then."],
  ["quay", 1, "There's a barge in from upriver.|Carrying what?|News, mostly. And some salt."],
  ["building", 2, "What are they putting up there?|Nobody's told me.|Nobody's told the builders either, by the look of it."],
  ["wall", 1, "The wall makes me feel safer.|It makes me feel shut in.|That's the same feeling, {b}, from the other side."],
  ["press", 3, "Have you seen the paper?|My name's in it.|What for?|A lost pig. But it's my name."],
  ["press", 2, "The paper says prices will fall.|The paper says a good deal.|It's gone up a farthing itself."],
  ["press", 2, "Did you read the letter in the paper about the pump?|I wrote the letter in the paper about the pump.|It was very strongly put."],
  ["early", 1, "The almanac promises an eclipse this year.|Of what?|It doesn't say. Something large."],
  ["mid", 1, "They say the earth goes round the sun.|Who says?|A man with a telescope.|I'd want to look through his telescope."],
  ["mid", 1, "Have you tried this coffee they talk of?|Once.|And?|I was awake till Thursday."],
  ["late", 1, "My brother has gone to America.|Has he written?|Once. He says it's large."],
  ["late", 1, "They want to take my likeness with a camera.|Does it hurt?|Only when you see the result."],
  ["couple", 3, "Did you bar the door?|I thought you had.|Then the hens have the kitchen."],
  ["couple", 2, "What did your mother say?|She says you've improved.|Since when?|She didn't say."],
  ["strangers", 2, "You're new here.|Since the spring.|How do you find it?|I ask somebody, usually."],
  ["kin", 2, "You've your father's nose.|He wants it back.|He can have the temper too."],
  ["worker", 1, "How's the work?|There's plenty of it.|And the pay?|There's less of that."],
  ["jobless", 2, "Found anything yet?|A day here, a day there.|It adds up.|Not to a week.", "any"],
  ["duo", 6, "You hum all day long.|You married it.|I married the hymns.", "couple"], ["duo", 6, "Same bench tomorrow?|Same bench, same bread.|Good."], ["duo", 5, "The master says we talk too much.|To each other?|To him we don't talk at all."],
  ["mates", 2, "Did the master see you come in late?|He sees everything.|Did he say anything?|He doesn't need to."],
  ["far", 2, "My feet know every stone of that road.|Move nearer your work.|Move my work nearer me."],
  ["poor", 2, "Can you spare a candle end?|I've the end of an end.|Then we'll share the dark."],
  ["rich", 2, "The new carpet came.|From where?|A long way off. It cost every mile of it."],
  ["old", 2, "In my day this was all fields.|It's still mostly fields.|Fewer of them."],
  ["old", 1, "I knew your grandfather.|What was he like?|Like you, but he listened."],
  ["young", 2, "Are you going to the dance?|If my boots are back from the cobbler.|Dance in your stockings.|Not near you."],
  ["court", 3, "I saw you looking at me in church.|I was looking at the window.|I was in front of the window.|So you were."],
  ["stall", 3, "Is this fish fresh?|It was this morning.|Which morning?"],
  ["tap", 3, "Whose round is it?|Yours.|It was mine last time.|Then you've had the practice."],
  ["walk", 3, "A lovely evening for a walk.|We're only going to the gate and back.|It's a lovely gate."],
  ["fire", 6, "Is that smoke?|It's past the roofs there, look.|Get your bucket. I'll get mine."],
  ["any", 2, "{b}! I was only just talking about you.|Nothing good, I hope.|Nothing good at all."],
  ["any", 2, "How's that knee of yours?|It tells me when it'll rain.|And will it?|It's a knee, {a}. Not an almanac."],
  ["any", 2, "You still owe me a shovel.|I gave it back.|You gave back a handle."],
  ["any", 2, "Have you seen my goose?|What does it look like?|Like a goose, {b}."],
  ["any", 1, "Your gate was open last night.|So that's where the goat went.|It was in our kitchen."],
  ["any", 1, "I hear your cousin has gone to sea.|He gets sick in a washtub.|Then he'll have company."],
  ["any", 1, "Is that a new hat?|It was my brother's.|It looks like it misses him."],
  ["any", 1, "You look tired, {b}.|The baby has opinions.|They grow out of it.|Yours didn't.", "parent"],
  ["any", 1, "Did you mend that roof?|I moved the bucket.|That's not the same thing."],
  ["any", 1, "They say {b} has come into money.|I've come into a cough.|That's all I'd heard, too."],
  ["any", 1, "Will you come by on Sunday?|Is there soup?|There's always soup.|Then I'll come."],
  ["morning", 3, "Off to work?|Where else?|Then I'll walk slower and be late with you.", "worker"],
  ["evening", 3, "Done for the day?|My back is. The rest of me has the pigs to feed.|Give them my best."],
  ["evening", 2, "Supper's on. Are you coming in?|In a minute.|You said that yesterday.", "couple"],
  ["night", 4, "You're about late.|So are you.|Then neither of us saw the other."],
  ["spring", 3, "First warm day.|Don't say it out loud. It'll hear you."],
  ["spring", 2, "Are your beans up?|They were. Then the pigeons were."],
  ["summer", 3, "This heat. I could sleep standing.|I've seen you do it, {a}."],
  ["summer", 2, "The river smells.|It's the tide.|It's the tanner.|It's both."],
  ["harvest", 4, "They say it's a good crop this year.|They said that last year.|And we ate, didn't we?"],
  ["harvest", 3, "My hands are raw. Two fields to go.|Send the boys over. Mine can help tomorrow."],
  ["winter", 4, "Have you wood enough?|Till the new year, if we're careful.|Come and ask before you burn the chairs."],
  ["winter", 3, "My breath froze on the blanket.|Two blankets, then.|That was the second one."],
  ["snow", 5, "Mind the step, it's all ice.|I found that out already.|Is that why you're limping?"],
  ["snow", 4, "The children want to be out in it.|So do I, if I'm honest."],
  ["rain", 7, "Lovely weather.|For ducks.|The ducks have gone in."],
  ["rain", 6, "My shoes are full of it.|Stand under here a moment.|It's dripping on me here too."],
  ["hungry", 9, "There was no bread again.|The granary's bare. I went and looked.|What did you give the children?|Stories."],
  ["hungry", 7, "What are they asking for a loaf?|Don't ask. I did, and now I'm not hungry."],
  ["jobless", 7, "Any work going?|They turned six of us away this morning.|Try again tomorrow. Go early."],
  ["idle", 4, "Half the street's out of work.|And the other half's afraid for theirs."],
  ["low", 5, "I've a mind to pack up and go.|Where to?|Somewhere with a council that listens."],
  ["low", 4, "Somebody ought to say something.|Somebody should.|Not me, mind you.|No. Nor me."],
  ["taxed", 8, "Have they been to yours for the tax?|They counted the hens, {a}.|Hide the hens."],
  ["high", 4, "You know, it's not a bad town, this.|Don't tell anyone. They'll all come."],
  ["high", 3, "I was going to leave last year.|What stopped you?|This. Standing about, talking to you."],
  ["raid", 40, "Are the gates shut?|They're shut.|Then why are you running?"], ["raid", 40, "Get the children indoors!|They're in. Come away from the wall."],
  ["fire", 40, "Is everyone out?|I think so. Get a bucket!"], ["fire", 40, "I can feel it on my face from here.|Stand back, {a}. Let them through with the water."],
  ["plague", 30, "Don't come closer, {b}.|Is it your house?|Next door. There's a cross on it."], ["plague", 25, "I counted four carts this morning.|Don't count them."],
  ["thieves", 6, "They had the silver spoons off the Widow's table.|While she was in?|While she was eating."],
  ["thieves", 5, "I've put a chair against the door.|I've put my mother-in-law against ours."],
  ["church", 2, "Did you hear the sermon?|Every word.|What was it about?|It was very long."],
  ["church", 1, "The bell's flat.|It's always been flat.|I only noticed today, and now I can't stop."],
  ["market", 2, "Going to the market?|Only to look.|You said that the day you bought the pig."],
  ["inn", 2, "I'll see you at the inn.|I told my wife I'd given it up.|So did I. We'll sit at the back.", "evening"],
  ["school", 3, "Our eldest can write his name now.|Can he write yours?|He can't spell it. Nor can I.", "parent"],
  ["well", 1, "Queue at the well again.|One bucket and forty opinions."],
  ["building", 5, "What are they putting up there?|A house.|We have a house.|Other people want one."],
  ["building", 4, "Hammering since dawn.|It'll stop when the roof's on.|Then they'll start next door."],
  ["building", 3, "That scaffold doesn't look safe.|It isn't. My brother built it."],
  ["wall", 2, "I feel better for that wall.|I feel poorer for it.", "early"],
  ["quay", 2, "A ship in this morning. Salt and letters.|Any for me?|They don't bring salt to a person, {b}."],
  ["smoke", 6, "I hung out white sheets.|And?|I brought in grey ones."],
  ["works", 4, "Twelve hours, and they dock you for a cough.|Don't cough, then.|I'm made of it, {b}.", "worker"],
  ["works", 3, "You can't hear the birds for the machines.|What birds?"],
  ["gas", 4, "You can read a newspaper in the street at night.|Who wants to read at night?|Nobody. But you could."],
  ["rail", 4, "The train took my aunt forty miles in an hour.|Was she well?|She was early. She's never been early."],
  ["park", 2, "I walked through the gardens this morning.|With whom?|With the ducks. You're as bad as my mother."],
  ["early", 2, "There's a comet, they say.|What does it want?|Nobody's asked it."],
  ["early", 2, "My grandfather remembers when this was all trees.|Mine planted cabbages here.|That explains the smell."],
  ["mid", 2, "Have you read the paper?|I had it read to me.|And?|Wars, and a man selling a horse."],
  ["mid", 2, "She's drinking tea now. Every afternoon.|With milk?|With her finger out."],
  ["late", 2, "They want to take my picture with a box.|Does it hurt?|You have to sit still.|Then it'll hurt you."],
  ["late", 2, "Everyone's in such a hurry now.|Can't stop, {a}, I'm late!"],
  ["couple", 9, "Did you bring the eggs?|What eggs?|I said eggs. This morning. At the door."], ["couple", 8, "You forgot your dinner.|You brought it all this way?|I was passing."], ["couple", 6, "We've been married how long?|Is this a trap?|Yes."],
  ["kin", 9, "You never visit.|I live in your house.|And still."], ["kin", 7, "Stand up straight.|I'm a grown person.|Then stand like one."],
  ["court", 6, "I baked too much. Would you have some?|You baked too much yesterday, too.|I'm careless."], ["court", 6, "Are you going to the dance?|Are you?|I asked first.|Then yes."], ["court", 5, "You walk this way often.|It's the quickest.|It isn't, you know."],
  ["strangers", 6, "You're new here.|We came up the road with one cart.|One cart's enough. Where are you lodging?"], ["strangers", 5, "Is it always this loud?|You'll stop hearing it.|When?|What?"],
  ["mates", 8, "He's in a mood today.|When isn't he?|Keep your head down and look busy."], ["mates", 7, "Did you leave the tools out?|That was you.|Then neither of us did."],
  ["far", 5, "It's a long walk to work.|Move nearer.|With what?", "worker"], ["poor", 5, "Could you lend me till Friday?|Which Friday?|A good one, I hope."], ["rich", 4, "The new coach has velvet seats.|And the old one?|Also velvet. But tired velvet."],
  ["old", 4, "When I was a child, this was a field.|You say that every day.|It was a field every day."], ["old", 3, "I buried three mayors, you know.|Were they dead?|The first two were."],
  ["stall", 22, "How much for the cheese?|Two.|For that? I've seen bigger mice.|Then eat a mouse."], ["stall", 22, "Are these fresh?|They were swimming this morning.|So was I, and look at me."], ["stall", 18, "Three for two, since it's you.|You say that to everyone.|And everyone buys three."], ["stall", 18, "That's short weight.|It's a heavy thumb, I'll grant you.|Take it off the scale, then."], ["stall", 14, "Apples! Not a worm in them.|What's that?|A lodger."],
  ["tap", 22, "One more, and then home.|That's what you said at four o'clock.|And I meant it at four."], ["tap", 20, "Who's paying?|I paid last time.|That was a funeral, {b}.|I still paid."], ["tap", 18, "This ale's thin.|It's the river.|It's all river."], ["tap", 14, "So the horse says to the parson…|I've heard it.|You haven't heard me tell it."],
  ["bucket", 22, "Mind your skirts, it's slopping over.|It's only water.|It's cold water."], ["bucket", 20, "Did you hear about the miller's daughter?|No. Put the bucket down and tell me."],
  // New York's own talk, each in its year
  [NY(1683, 1705), 14, "My father still calls it New Amsterdam.|So does mine. Loudly."], [NY(1690, 1700), 14, "The English are building a church on Broadway.|Will it have a steeple?|It'll have a bill, I know that."],
  [NY(1765, 1776), 14, "Will you take tea?|Not at that price. Not with that tax on it."], [NY(1776, 1777), 30, "They read a declaration out on the common.|What did it say?|That we're at war, as far as I could tell."], [NY(1776, 1777), 20, "They've pulled down the King's statue.|What for?|Musket balls, mostly."],
  [NY(1807, 1812), 20, "They mean to rule streets right up the island.|There's nothing up there but goats.|Then the goats will have good addresses."], [NY(1808, 1814), 14, "That boat went by with no sails at all.|What drives it?|A kettle, they tell me."],
  [NY(1826, 1842), 16, "Nine days from Buffalo, by the canal.|It took my father six weeks.|He liked to stop and talk."], [NY(1880, 1896), 16, "Have you walked the new bridge yet?|To Brooklyn? Why would I go to Brooklyn?"], [NY(1882, 1896), 16, "They've lit the street with wires.|What's in the wires?|Nobody can say. Don't touch them."], [NY(1886, 1896), 12, "She's enormous. You can see her from the ferry.|What's she holding?|A light. And a book, so she must be patient."],
  [NY(1898, 1901), 30, "So we're one city now, us and Brooklyn.|Did anyone ask Brooklyn?"], [NY(1898, 1901), 20, "They're going to run trains under the ground.|Under? On purpose?"],
  ["walk", 22, "They've done the beds nicely.|I'd have put the red ones at the back.|You always would."], ["walk", 20, "Listen. A blackbird.|Where?|You talked, and it's gone."],
];
// what the paper said lately gets talked over in the street
const NEWS = n => { const t = n.t.toLowerCase(); return /fire|burn/.test(t) ? ["Did you see what the fire left?|Nothing. A chimney and a kettle.|I can still smell it."] : /thief/.test(t) ? ["They caught him, did you hear?|With one leg over the sill.|Which leg?|Does it matter?"] : /explosion/.test(t) ? ["I thought it was the end of the world.|It was only next door's experiment.|My windows don't know the difference."] : /ballad/.test(t) ? ["I can't get that song out of my head.|Don't sing it.|I wasn't going to… hm, hm, hm…"] : /sermon/.test(t) ? ["Were you there for the preacher?|For the first hour.|You missed the good part. It ended."] : /cordial/.test(t) ? ["I tried that cordial.|Did it work?|I've never felt so ill so quickly."] : /frost|storm|rain|summer|hungry/.test(t) ? ["I've never known a year like it.|My mother has. She mentions it daily."] : /plague|cholera|fever|pox|flux/.test(t) ? ["Are yours all well?|So far. And yours?|So far."] : /peace/.test(t) ? ["So it's peace, then.|Until the next one.|Let's have today, at least."] : /war|soldier|levy/.test(t) ? ["They're taking men for the army again.|Not mine.|They said that at my sister's, too."] : /raider/.test(t) ? ["I've not slept since the raid.|They're gone, {a}.|So they were the last time."] : /ship|quay|trade/.test(t) ? ["Trade's picking up, they say.|My purse hasn't heard."] : null; };

export class Speech {
  constructor(world, box) { this.world = world; this.box = box; this.live = []; this.free = []; this.told = new Map(); this.t = 0; this.look = 0; }
  // somewhere to hear talk: near the ground, near the middle of the view
  clear() { for (const k of this.live) this.end(k); this.live = []; }
  end(k) { if (k.el) { const e = k.el; k.el = null; e.classList.remove("in"); setTimeout(() => { if (!e.used) e.remove(); }, 400); } for (const t of [k.a, k.b]) if (t.saying === k) t.saying = null; if (!k.a.still && k.a.chat > 0) { k.a.chat = Math.min(k.a.chat, 0.05); k.b.chat = Math.min(k.b.chat || 0, 0.05); } }
  // the line for these two, from what is true of them and of the town today
  choose(sim, folk, a, b, day, at) {
    const s = sim, year = s.year, who = p => { const h = folk.at?.get(p.h); return Object.assign(Object.create(p), { age: folk.age(p), ta: folk.trade(p), foul: (h?.foul || 0), kids: folk.homes?.get(p.h)?.some(q => q.pa === p.id || q.ma === p.id) }); }, A = who(a), B = who(b), kinds = this.kinds ||= new Set();
    if (this.t - (this.kindT ?? -99) > 4) { this.kindT = this.t; kinds.clear(); this.rising = false; for (const o of s.b) { kinds.add(o.kind); if (o.rise && Math.abs(o.cx - this.world.view.x) < 60 && Math.abs(o.cz - this.world.view.z) < 60) this.rising = true; } }
    const c = { city: s.city, season: s.season, day, year, wet: this.world.wet || 0, hungry: s.hungry, idle: s.idle || 0, mood: s.mood, tax: s.tax, raid: !!s.raid, plague: !!s.plague, fire: !!s.blaze && s.b.some(o => o.fire), vote: s.vote, lines: (s.lines || []).filter(l => l.open).length, crime: s.pop > 60 ? s.crime || 0 : 0, building: this.rising, at, has: k => kinds.has(k) }, L = []; let sum = 0;
    const add = (w, txt) => { const seen = this.told.get(txt); if (seen !== undefined) w *= this.t - seen < 240 ? 0.01 : 0.35; L.push([w, txt]); sum += w; };
    for (const [k, w, txt, k2] of T) if ((typeof k === "function" ? k : W[k])(c, A, B) && (!k2 || W[k2](c, A, B))) add(typeof k === "function" ? w * (this.local || 1) : w, txt);
    for (const n of s.log.slice(-4)) if (n.year === year || n.year === year - 1 && s.season < 3) { const l = NEWS(n); if (l) for (const x of l) add(7, x); }
    let r = Math.random() * sum; let txt = L[0][1]; for (const [w, x] of L) if ((r -= w) <= 0) { txt = x; break; } this.told.set(txt, this.t); return txt.replace(/\{a\}/g, a.n).replace(/\{b\}/g, b.n).split("|");
  }
  frame(dt, sim, folk, day, speed, on) {
    if (folk !== this.folk) { this.folk = folk; if (this.live.length) this.clear(); }        // (another town: the last one's talk stops where it was)
    const W3 = this.world, cam = W3.cam, v = W3.view; if (!on || !folk || v.dist > 78) { if (this.live.length) this.clear(); if (folk) folk.ear = null; return; } const run = speed ? dt * (speed > 1 ? Math.min(1.6, 1 + speed * 0.12) : 1) : 0; this.t += run; this.look -= run; folk.ear = [v.x, v.z, 14 + v.dist * 0.5];
    if (this.look < 0 && this.live.length < 6) { this.look = 0.35; const R = 12 + v.dist * 0.55, fx = cam.position.x, fz = cam.position.z, free = t => !t.saying && !t.done && Math.abs(t.x - v.x) < R && Math.abs(t.z - v.z) < R && Math.hypot(t.x - fx, t.z - fz) < 75 && folk.age(t.p) >= 14;
      const stood = [], stroll = []; for (const t of folk.trips) { if (t.ride && t.leg === 1 || this.live.length >= 6 || !free(t)) continue; let o = null, at = "";
        if (t.chat > 0.4 && t.with) { o = folk.by.get(t.with)?.trip; if (!o || o.with !== t.p.id || !(o.chat > 0) || !free(o)) continue; } else if (t.still && t.wait > 3 && (t.hush ?? 0) < this.t) { at = t.to.kind; o = stood.find(q => q.to === t.to && Math.hypot(q.x - t.x, q.z - t.z) < 3.4 && free(q)); if (!o) { stood.push(t); continue; } if (Math.random() < 0.5) continue; } else if (!t.still && !(t.chat > 0) && !(t.pause > 0) && t.k > 1 && (t.hush ?? 0) < this.t) {        // (two going the same way talk as they walk)
          o = stroll.find(q => Math.hypot(q.x - t.x, q.z - t.z) < 2.6 && Math.cos((q.a || 0) - (t.a || 0)) > 0.8 && free(q)); if (!o) { stroll.push(t); continue; } } else continue;
        if (this.live.some(k => Math.hypot(k.a.x - t.x, k.a.z - t.z) < 7)) continue;        // (one talk to a corner, so the bubbles can be read)
        if (!this.sight(t.x, W3.land.height(t.x, t.z) + 1.8, t.z) || !this.sight(o.x, W3.land.height(o.x, o.z) + 1.8, o.z)) continue;
        const k = { a: t, b: o, lines: this.choose(sim, folk, t.p, o.p, day, at), n: -1, left: 0.25 }; t.saying = o.saying = k; if (at) { t.a = Math.atan2(o.x - t.x, o.z - t.z); o.a = t.a + Math.PI; } this.live.push(k); } }
    const gone = []; for (const k of this.live) {
      k.left -= run; const { a, b } = k; if (a.done || b.done || a.p.gone || b.p.gone || Math.hypot(a.x - b.x, a.z - b.z) > 5.5) { gone.push(k); continue; } if (a.still) { a.wait = Math.max(a.wait, 1); b.wait = Math.max(b.wait, 1); } else if (a.chat > 0 && b.chat > 0) { a.chat = Math.max(a.chat, 1); b.chat = Math.max(b.chat, 1); }
      if (k.left <= 0) { k.n++; if (k.n >= k.lines.length) { a.hush = b.hush = this.t + 9 + Math.random() * 14; gone.push(k); continue; } const s = k.lines[k.n]; k.left = 1.35 + s.length * 0.052; if (k.el) k.el.remove(); const e = k.el = document.createElement("div"); e.className = "say"; e.textContent = s; this.box.append(e); e.offsetWidth; e.classList.add("in"); k.fresh = 1; }
      if (!k.el) continue; const t = k.n % 2 ? b : a, gy = Math.max(0.2, W3.land.height(t.x, t.z)), p = this.v ||= cam.position.clone(); p.set(t.x, gy + 2.15, t.z); const far = p.distanceTo(cam.position); p.project(cam); const x = (p.x + 1) / 2 * innerWidth, y = (1 - p.y) / 2 * innerHeight; if ((k.see = (k.see ?? 0) - dt) <= 0) { k.see = 0.2; k.hid = !this.sight(t.x, gy + 1.8, t.z); }
      const off = p.z > 1 || x < 0 || y < 0 || x > innerWidth || y > innerHeight + 40 || k.hid; k.el.classList.toggle("off", off); const z = Math.max(0.72, Math.min(1.25, 30 / far + 0.35)); k.off = off; k.x = x; k.y = y; k.z = z; k.far = far; k.w = k.el.offsetWidth * z; k.h = (k.el.offsetHeight + 12) * z; k.x = Math.max(k.w / 2 + 8, Math.min(innerWidth - k.w / 2 - 8, x)); k.el.style.zIndex = 999 - Math.round(far); }
    // nearer ones keep their place; one that would cover another goes above it, and waits unseen if there's no room there
    const set = []; for (const k of this.live.filter(k => k.el && k.x !== undefined && !k.off).sort((p, q) => p.far - q.far)) { let y = k.y; for (let n = 0; n < 6; n++) { const o = set.find(o => Math.abs(o.x - k.x) < (o.w + k.w) / 2 + 4 && y > o.top - 2 && y - k.h < o.y); if (!o) break; y = o.top - 4; } const up = k.y - y; k.up = k.up === undefined || k.fresh ? up : k.up + (up - k.up) * Math.min(1, dt * 8); k.fresh = 0; if (up > 120 || k.y - up - k.h < 0) { k.el.classList.add("off"); continue; } set.push({ x: k.x, w: k.w, y, top: y - k.h }); }
    for (const k of this.live) if (k.el && k.x !== undefined) k.el.style.transform = `translate(${k.x.toFixed(1)}px,${(k.y - (k.up || 0)).toFixed(1)}px) scale(${k.z.toFixed(3)}) translate(-50%,-100%)`;
    if (gone.length) { for (const k of gone) this.end(k); this.live = this.live.filter(k => !gone.includes(k)); }
  }
  // is there a house between us and them?
  sight(x, y, z) { const c = this.world.cam.position, dx = c.x - x, dy = c.y - y, dz = c.z - z, l = Math.hypot(dx, dy, dz); for (let t = 1.2; t < l - 0.5; t += 1.2) if (this.world.solidAt(x + dx / l * t, z + dz / l * t, y + dy / l * t, 0)) return false; return true; }
}
