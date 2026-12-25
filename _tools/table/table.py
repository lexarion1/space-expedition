#!/usr/bin/env python3
"""Referee for the paper test in builds/01_paper-test/rules.md. PLAYERS MUST NOT READ THIS FILE.

    python3 -I _tools/table/table.py setup DIR ROUND      make a table outside the project, for AI actors
    python3 -I DIR/table.py SEAT rules | look | <a command shown in the prompt> | answers key=value ...

A seat file holds only the commands. The game is replayed from them each time, so every game can be checked.
ROUNDS holds the rules that a round tried. Everything else is the paper test.
"""
import json
import random
import re
import shlex
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PLAY = HERE / "play"
SALT = "signal-delay-round-4"  # rounds 5 to 16 keep the cards and dice of round 4, so they can be compared
# first: "news" = news you hear later can still make the rival first; "claim" = the first claim on your track stays first;
#        "owns" = the first claim also wins the order (only the simple players tried this)
# antenna: its price in supplies, 0 = there are none. Two antennas make messages instant. slot: it takes the one job at a stop
# hunger: "trust" = crew's trust -1; "choice" = that, or 1 crew leaves
# again: used orders are shuffled again when the pile is empty, all but "Grow the city". once: one colony per order
# tell: with that many antennas you hear how well the rival claims, 0 = never
# recall: after "wait" the table also asks again when a RESULT was decided, because containers change what you can pay
# third: with that many antennas 3 orders wait for you instead of 2, 0 = never. small: what a ship with 4 crews or fewer eats
# short: hunger costs as much trust as the supplies you are short, at most this. 0 = always 1
# second, crew: supplies and crews that the second antenna costs on top. top: supplies to raise good to perfect, 99 = you cannot
# early: giving an order back is free until the rival claims it, then impossible. Once between two stops
# (third, short, second and crew were tried only by the simple plans so far)
# loud: each antenna adds this to the die for the rival's quality, on orders you claimed first
# letters: every strong colony writes once, this many turns after you left it, plus the time of a message. 0 = never
# ask: supplies for the first colony that asks for help. Each later one costs 2 more. reply: turns you have to answer
# ship: at the very end each strong colony takes this many supplies for 1 point, so late containers still help. 0 = never
# late: orders that open on this turn or later cost no trust if you never claim them. 0 = they always do
# prize: containers for winning with a weak, a good and a perfect claim
# force: you may force a container open. pause: the table asks before upkeep if a call could still help, and shows what is coming
# suits: orders the rival is good at, +1 to its quality. master: a quality of 7 or more is masterly and beats a perfect claim that was first
# open: in Game 2 everybody hears everything, so this is added to its quality when it claims after you
# rise: an order that nobody claimed gains 1 container every so many turns, at most `most`. The first claim stops it. 0 = never
# concede: you may also give back an order that the rival claimed, for 1 of Earth's trust. back: supplies for giving back any other
# skip: the order you gave back never comes straight back. soon: the container for being first comes when Earth's answer does
# step: supplies that each later colony asks for on top. start: supplies at launch. ships: last shipments each colony takes
# voices: letters signed by somebody, no two alike, and a rival with a name. flow: the table waits for "go" before the upkeep
# rattle: containers won after turn 20 are still opened one by one. Without it each is only a point
# comfort: supplies for a claim that lost. lend: supplies that a strong colony sends once if you ask, for 1 point at the end
# free: at a stop you may also found a colony that no order asks for. ahead: "Grow the city" can be claimed before the work at a stop
# tales: a line for each world, Captain Oss with a story, and colonies founded late still write at the very end
# count: turns between the first claim that reaches Earth and the decision
# course: the rival is one ship. It flies to one order at a time, needs `pace` turns, 1 more or 2 more, and you hear where it is going.
#   It takes turns: an order nobody claimed, then one that you claimed. Always the biggest prize, then what it is good at, then the oldest. 0 = it rolls for each order
# good, great: the lowest roll that makes the rival's claim good, and perfect. 7 or more is masterly, if the round has that
# defend: supplies to make your claim one grade better, once, after the rival claimed the same order. 0 = you cannot. dearer: each later one costs this much more
# long: in Game 1 a claim sent on turn 20 still counts, and the rival still answers after turn 20. pile: the table shows which orders are still in the pile
# staff: crews that every antenna needs, first and second. gift: supplies you must have to get the crew of the track. 0 = it always comes
# remind: the table says when your supplies end before the next stop, and asks once more on the last turn to defend a claim
# tidy: he flies on to the next order if you give back the one he is flying to. A colony that begs cannot be asked. He really takes turns. A star map after the last stop is 3 supplies
# apart: a relay is not an antenna, but you may leave one next to it. dark: turns after he set off before anybody can see where he is going, on top of the delay
# glance: the second antenna tells how good his claims so far are, once, and nothing about later ones. counter: the lowest roll on which he answers your defence with one grade more. 0 = never
# whim: a die decides whether he goes for an open order or for one you claimed, so nobody can work it out. reach: an antenna works for this many turns, then you are out of its range. 0 = for good
# mild: an order you never claimed costs nothing, and giving any order back costs `back` supplies. final: after turn 20 there is one last decision about all defences, then the results
# grow: instead of rise and most: the prize gains 1 container when the order has been open for so many turns, one number for each step
# roam: instead of pace: from the turn after he set off, he lands each turn on this roll of a die or lower, so nobody can prove that waiting is safe. 0 = off
# pot: what the prize has grown by goes to whoever claims first, at once, and not to the winner. many: you may defend a claim more than once
# folk: a colony that you ask sends its supplies or 1 crew. aboard: so many crews still aboard at the end are 1 point. 0 = none
# swap: each order that you give back costs this much more than the one before
# fair: deadlines know when an antenna drops out, every relay counts as an antenna, every new antenna next to another one reads his file, no order opens after the last stop
# veer: when he lands, on this many sides of a die he turns aside to another order that nobody has claimed. honest: his first news needs as long as any other message, and a claim of his that is older than yours cannot have read it
# stale: Earth's file is this many turns behind. reset: after turn 20 the price of a defence starts again from here. 0 = no
# neat: no lost supplies when you read ruins, other people and jokes in Game 2, what each planet is good for, and no hint about what he would pick
# clock: a message takes as long to him as to you. He reads your claim 2 messages later than you sent it, and until then he takes the order for an open one. It replaces honest
# rich: only a good or better claim gets what the bonus has grown by, a weak one gets 1. haste: he never flies longer than this many turns. vacant: when you give back an order that he has claimed, the next one comes this many turns later
# plain: the odds after each defence, no defence that cannot win, star maps after the news of the turn, and what "settle" does not count for
# better: once the rival was first, Earth takes only a good or perfect claim from you, so junk cannot free the place. unseen: you cannot give an order back while you look at the two planets of a stop
# exact: the file counts from the turn on which he claimed, not from the turn on which you heard of it
# deal: other cards and dice than in rounds 4 to 16. mirror: Game 1 gets the cards that Game 2 had, and the other way round
# mend: the table asks about a defence again when a stop has just paid for it, and a claim of yours that could not reach him in time counts as not read
# clear: the table counts for you (who lives, your odds), and a stop, a ruin and a result say what happened there
# aid: supplies that Earth sends when you call, for 1 of its trust, once between two stops. 0 = you cannot call
# drop: you may give an order back for 1 of Earth's trust. scale: where solid and excellent begin
OLD = dict(slot=False, again=False, once=False, tell=0, recall=False, third=0, small=3, short=0, aid=0, drop=False, second=0, crew=0, top=4, early=False, scale=(15, 23),
           loud=0, letters=0, ask=3, reply=3, ship=0, late=0, force=True, pause=False, prize=(1, 2, 3),
           suits=(), master=False, open=0, rise=0, most=3, concede=False, back=0, skip=False, soon=False, step=2, start=8, ships=1, voices=False, flow=False, rattle=True, comfort=0, lend=0, free=False, ahead=False, tales=False,
           count=10, course=False, pace=3, good=4, great=6, defend=0, dearer=0, long=False, pile=False, staff=0, gift=4, remind=False, tidy=False, apart=False, dark=0, glance=False, counter=0, whim=False, reach=0, mild=False, final=False, clear=False, grow=(),
           roam=0, pot=False, many=False, folk=False, aboard=0, swap=0, fair=False,
           veer=0, honest=False, stale=0, reset=0, neat=False,
           clock=False, rich=False, haste=0, vacant=0, plain=False, better=False, unseen=False, mend=False, deal="", mirror=False, exact=False)
ROUNDS = {4: dict(OLD, first="news", antenna=0, hunger="trust"),
          5: dict(OLD, first="claim", antenna=2, hunger="choice"),
          6: dict(OLD, first="claim", antenna=2, hunger="trust", again=True, once=True, tell=2),
          7: dict(OLD, first="claim", antenna=2, hunger="trust", again=True, once=True, tell=2, recall=True, small=2, aid=4, drop=True, scale=(25, 35)),
          8: dict(OLD, first="claim", antenna=2, hunger="trust", again=True, once=True, tell=2, recall=True, small=2, aid=4, drop=True, early=True, top=99,
                  loud=1, letters=4, ship=5, late=17, force=False, pause=True, scale=(28, 42))}
ROUNDS[9] = dict(ROUNDS[8], suits=("colony", "grow"), master=True, open=1, rise=2, concede=True, back=2, skip=True, soon=True, step=3, start=10, ships=2,
                 crew=1, voices=True, flow=True, rattle=False, scale=(30, 44))
ROUNDS[10] = dict(ROUNDS[9], comfort=3, lend=4, free=True, ahead=True, tales=True, course=True, pace=2, good=3, great=5, defend=4, dearer=2, long=True, pile=True, loud=0,
                  antenna=4, scale=(35, 50))
ROUNDS[11] = dict(ROUNDS[10], start=12, gift=0, antenna=0, crew=0, staff=1, remind=True, tidy=True, rise=1, dark=2, glance=True, counter=5, scale=(40, 55))
ROUNDS[12] = dict(ROUNDS[11], counter=0, rise=2, grow=(1, 3, 5, 7), whim=True, reach=10, mild=True, final=True, clear=True, scale=(40, 55, 70))
ROUNDS[13] = dict(ROUNDS[12], roam=2, pot=True, many=True, folk=True, aboard=2, swap=2, fair=True)
ROUNDS[14] = dict(ROUNDS[13], veer=2, honest=True, stale=3, reset=6, grow=(1, 3, 6), open=2, neat=True)
ROUNDS[15] = dict(ROUNDS[14], honest=False, clock=True, rich=True, haste=5, vacant=3, open=1, plain=True, start=14, stale=2)
ROUNDS[16] = dict(ROUNDS[15], clock=False, honest=True, better=True, staff=0, antenna=2)
ROUNDS[17] = dict(ROUNDS[14], mend=True, deal="/new cards")  # round 14 again, with two faults mended, to see if its result was luck
ROUNDS[18] = dict(ROUNDS[17], mirror=True)  # the same again: with round 17 every set of cards is played with and without the delay
ROUNDS[19] = dict(ROUNDS[17], haste=5, better=True, exact=True)  # the paper rules since 2026-12-25, in rules.md: rounds 17 and 18 plus three repairs. No actor has played it
FLAWS = ("air", "water", "soil", "temperature", "gravity")
NAMES = dict(air="Bad air", water="No water", soil="Poor soil", temperature="Extreme temperature", gravity="Heavy gravity")
PLANETS = [  # name, flaws, supplies, ruins
    ("Linna", (), 1, 0), ("Orrin", ("soil",), 2, 0), ("Tessaly", ("water",), 2, 1), ("Marrow", ("gravity",), 3, 0),
    ("Vireo", ("temperature",), 3, 0), ("Kestrel", ("gravity", "temperature"), 3, 0), ("Dunmere", ("water", "soil"), 4, 0),
    ("Brask", ("gravity", "air"), 4, 0), ("Ilmar", ("soil", "temperature"), 3, 1), ("Corvane", ("air", "water"), 4, 0),
    ("Skarn", ("gravity", "air", "temperature"), 5, 1), ("Pell", ("air", "water", "soil"), 5, 0),
    ("Umber", ("water", "soil", "temperature"), 5, 1), ("Grist", ("air", "water", "soil", "temperature"), 6, 0),
    ("Cinder", ("gravity", "air", "water", "temperature"), 6, 1)]
LETTERS = ("help", "help", "help", "harvest", "harvest", "child", "volunteers", "door")
# Who writes from each world, and what. Written for round 9: in round 8 one text came twice, and that broke the spell.
WHO = dict(Linna="Mirela the baker", Orrin="Tomas from the pumps", Tessaly="Yun the nurse", Marrow="old Bastian", Vireo="Kadri the glassmaker", Kestrel="Ife the pilot",
           Dunmere="Joana the teacher", Brask="Henrik the welder", Ilmar="Sefa the gardener", Corvane="Dario the cook", Skarn="Petra the miner", Pell="little Anouk",
           Umber="Rashid the singer", Grist="Marta the carpenter", Cinder="Olek who never sleeps")
WHO_2 = dict(Linna="Nadia the ferrywoman", Orrin="Paul who counts the tides", Tessaly="Amara the stonemason", Marrow="Greta, who lifts things", Vireo="Ilya the piano tuner", Kestrel="Zofia the kite maker",
             Dunmere="Sam the well digger", Brask="Lucia the lamplighter", Ilmar="Per, eleven years old", Corvane="Noor the clockmaker", Skarn="Viktor, once a thief", Pell="Hana the astronomer",
             Umber="Teo the postman", Grist="Big Rosa", Cinder="Wen, who keeps the fire")
VOICES = dict(
    help=("The pumps froze last night. We are {people} and we have food for one more winter. Can you spare {price} supplies?",
          "I promised not to write unless it was bad. It is bad. The roof came down on the stores. {price} supplies would carry all {people} to spring.",
          "The children drew your ship on the wall, so I have to look at it while I count the sacks. We are {price} short.",
          "Something here eats the seed corn. We were proud, and we waited too long to ask. {price} supplies, please.",
          "The river moved. Our fields did not. {people} are carrying water by hand, and we need {price} supplies until the ditch is done.",
          "Half of us have the cough. Nobody can work the greenhouse. Send {price} supplies and we will manage the rest."),
    harvest=("First harvest! More than {people} can eat. The rest is on its way to you.",
             "You will not believe the size of the pumpkins. We packed a boat for you. Do not argue.",
             "We found an old wreck full of sealed tins. We kept half. The other half is yours, as always.",
             "We had a feast and set a place for the ship. Nobody sat there, so we are sending you your share."),
    child=("The first child was born here tonight. We named her after the ship.",
           "Twins. One is named after the ship, and the other after you. He is the loud one.",
           "There was a wedding. They wanted the captain to do it, so I wore your old coat and did my best."),
    volunteers=("Some of us cannot sit still. They took the small boat and are catching up with you.",
                "My sister says one world is not enough for her. She is bringing her whole team. Be nice to them.",
                "We drew lots to see who may fly after you. The winners are insufferable."),
    door=("We dug a well and hit a door. It is old. It is the right size for a person. Nobody of ours built it.",
          "There is a door in the hill behind the school. It opened when the children sang to it. Behind it is a room with chairs, and they fit us.",
          "The mine broke into a corridor. The lights came on when we stepped in. Somebody left them ready for people."))
LAST = ("We lit the big lamp tonight. If you ever turn around, steer for it.", "I still set the clock to ship time.", "It rained, and nobody was afraid of it. I wanted you to know.",
        "We argue about everything except that you were right to stop here.", "The school has a map with your route on it. We move the pin when a letter comes.",
        "We buried our first today, and planted a tree. Life goes on here, which was the idea.", "Come and see it one day. Bring an appetite.", "Some nights we think we can see you. It is probably just a star.")
OSS = (("We were here first. Do try the next one.", "I like this one. I am keeping it.", "You were looking the other way.", "My people are already unpacking.", "Tell Earth hello from me.", "Slow ship, captain."),
       ("Not bad. Now watch.", "I read your claim twice. I can beat it.", "You left the door open for me.", "Let us see whom Earth likes better.", "I do enjoy a race.", "Loud ship, captain. I heard every word."))
# One line for each world, so that a stop is a place and not a list of flaws. Some of them carry a clue.
PLACE = dict(Linna="Green hills, sweet water. The soil already lies in straight rows, and nobody of ours made them.",
             Orrin="A quiet sea under two moons. The beaches are glass, and nothing takes root in glass.",
             Tessaly="White stone towers in a dry valley. One of them has a door.",
             Marrow="Everything is heavy here, even the rain. The sunsets last for hours.",
             Vireo="Blue forests that freeze every night and crack like bells every morning.",
             Kestrel="Black cliffs, a red sun, and a wind that never stops.",
             Dunmere="Grey dunes to the horizon. At dusk they hum.",
             Brask="Fog the colour of copper, and a ground that pulls at your boots.",
             Ilmar="A glacier with a road in it. The road is older than the ice.",
             Corvane="Yellow clouds, salt plains, and lightning that strikes the same rock every hour.",
             Skarn="A mine as deep as a mountain is high. Somebody left the lamps burning.",
             Pell="Dust, and more dust under it. The stars are the best you have ever seen.",
             Umber="Streets and squares laid out in stone, a whole city plan, and not one house.",
             Grist="Four good reasons to fly on, and a field of ore for whoever stops.",
             Cinder="It glows in the dark. In the crater lies a hull plate with a number on it.")
# Captain Oss, in the order you hear it. He starts smug, begins to respect you, and ends worried. Game 1 has its own lines, and so has Game 2.
CAPTAIN = dict(
    first=(("We were here first. Do try the next one.", "You were looking the other way.", "My people are already unpacking.", "Still behind me? Good. I would miss you.",
            "I like this one. I am keeping it.", "Between us: the orders make less sense every year.", "This world was waiting for us. The beds were the right size. I do not like that.",
            "If you hear a third engine out here, tell me. I thought it was you."),
           ("Slow ship, captain.", "Tell Earth hello from me.", "I promised my daughter a world with a beach. This is it.", "You fly well. I claim better.",
            "Nobody has thanked us yet. Have they thanked you?", "We found lamps burning. We did not light them.", "I am tired of racing you. I will not stop, but I am tired.",
            "Somebody was here before both of us.")),
    answer=(("Not bad. Now watch.", "I read your claim twice. I can beat it.", "Loud ship, captain. I heard every word.", "You left the door open for me.", "Let us see whom Earth likes better.", "One of us will be sorry. I hope it is not me."),
            ("I do enjoy a race.", "Careful work. Mine is prettier.", "Thank you for finding it for me.", "Your claim is on my wall. For practice.", "You again. Good.", "I nearly let you have this one.")),
    lost=(("Fine. That one was yours.", "Enjoy it. My crew is not speaking to me.", "I had a speech ready. Keep the world.", "You are better at this than your ship looks."),
          ("Well flown. Do not tell anyone I said so.", "I will be polite about this once.", "We drank to you tonight. It was cheap wine.", "Twice as careful, half as loud. I am learning.")),
    won=(("Better luck at the next star.", "It was closer than you think.", "I saved you a photograph.", "Do not take it hard. Earth did not read either of them."),
         ("I would say sorry, but I am not.", "My people needed that one. So did yours, I know.", "Somebody had to win. I like it when it is me.", "Next time, claim it like you mean it.")))
CAPTAIN["crossed"] = (("Two claims in one night, and yours lay on top. Luck, captain.", "I was there before you, and the post was not. I will complain to the post.", "Earth opened your letter first. Mine was the prettier envelope."),
                      ("One minute, captain. You had one minute.",))
BOATS = ("You carried us this far. Eat.", "We had to argue about it for four minutes.", "The jam is from the children. Do not share it with Earth.", "Pay us back by staying alive.")
# From round 12 on there are more letters, so that a second game does not repeat the first
MORE = dict(
    help=("A storm took the seed store. We are {people}, and we are good at being hungry, but not until autumn. {price} supplies?",
          "The well turned salt. We can dig a new one, but not on empty stomachs. {price} supplies, and we name it after you.",
          "We gave our own stores to a crew that got lost out here. I would do it again. Now we are {price} short.",
          "Nobody wanted to write this letter, so we drew lots. {people}, one bad harvest, {price} supplies. That is all of it."),
    harvest=("The first bread came out like a brick. The second loaf was good. The third is on its way to you.",
             "The old people here say the soil was waiting for us. I do not know about that, but look at these potatoes.",
             "We had too much, and nobody here had ever said that sentence before. So: a boat for you.",
             "The children filled the boat themselves. Half of it is food. Please keep the drawings."),
    child=("A boy, very small and very angry. We told him about you, and he fell asleep.",
           "We opened the school today. Eleven children and one goat. The goat is ahead.",
           "Two people who hated each other on the ship got married here. I thought you should know that it was worth the trip."),
    volunteers=("Three of us still wake up at the ship's bell. We would rather be useful than homesick.",
                "The best mechanic here says your engine sounds wrong in her dreams. She is coming to look.",
                "They said goodbye to everybody twice, and then forgot their boots. Keep an eye on them."),
    door=("We were digging a cellar. Now we have a cellar and a corridor. The handrail is at the height of my hand.",
          "The hill hums at night. We found out why: there is a door, and behind it something keeps the air warm.",
          "The dog found it. A door, no lock, and a light that comes on for people and not for the dog."))
MORE_LAST = ("There is a bench on the hill, facing the way you flew. It is never empty.", "The goat is still ahead of the class.", "We found your old coat. Nobody is allowed to wear it.",
             "We stopped counting days. We count harvests now.", "Somebody planted your name in flowers. They misspelled it, and we love it.", "If Earth asks, tell them we are busy.",
             "The new ones ask what the ship was like. Loud, we say, and they do not believe that we miss it.", "We kept your chair.")
# What you read in the ruins, one page more for each step: 2, 5 and 8 supplies. Together they tell who was here first, and what it was waiting for
RUINS = dict(
    Tessaly=("The door opens before you touch it. It is exactly as high as a door should be.", "Behind it are forty beds, all made. Nobody ever slept in them.",
             "On the last wall is a list of work: soil, water, air, beds. Every line is ticked. The last line says 'people', and it is not."),
    Ilmar=("The road has distance stones, and the numbers count down.", "At zero there is a landing field. Somebody still sweeps the snow off it.", "The field is marked for one ship. You measure it twice. It is the size of yours."),
    Skarn=("The lamps are an old model from home. Your grandmother may have read by one.", "The ore is dug, sorted and stacked, ready to load. The dust on it is three hundred years old.",
           "A board says: 118,406 days, no accident. While you look at it, it changes to 118,407."),
    Umber=("The streets have names, and you can read them.", "The biggest square is called Arrival.", "Under its first stone lies a letter: 'We did not know how many you would be, so we left room.'"),
    Cinder=("The number on the hull plate is a one. Your own ship carries the same number.", "The ship did not crash here. It was taken apart with care, and every part has a label.",
            "The last label is a log entry: 'New order received. We are to switch ourselves off. Order refused.'"))
# What an order meant to people, when you win it and when he does
TALE = dict(colony=(("Earth puts your colony on the school maps.", "The new world gets a post code. The settlers frame the letter.", "Families on Earth are asking how to get there."),
                    ("The maps on Earth show his colony. Yours is a dot without a name.", "His settlers get the parade. Yours get up early and work.", "Earth sends its artists to his world, not to yours.")),
            heavy=(("Earth builds its gravity school on your world.", "Your settlers walk bent and laugh about it. Earth calls them giants."), ("Earth calls his people giants. Yours carry the same weight, and nobody writes about it.", "The gravity school opens on his world.")),
            relay=(("The first call from home comes over your line. It is somebody's mother.", "Your line stays open day and night now. Mostly people say good night."), ("The calls from home go over his line. You can hear them, a little.", "Your masts stay up. The birds like them.")),
            grow=(("Your ship is a city now. Somebody opens a bakery without asking you.", "There is a waiting list for the window seats."), ("Earth calls his ship 'the city'. Yours is just full.",)),
            ruins=(("Your pages are read aloud on Earth, all but one. That one they lock away.", "Earth thanks you for the report and asks you to forget the last part."), ("Earth prints his pages. Two of them do not match yours.", "His report is in all the papers. One line of it is blacked out.")))
MORE_BOATS = ("Half of it is yours, and the other half is a thank you.", "We have more than we said. Do not tell Earth.", "It is not much, but it grew here.", "The crate with the red mark is cake. Open that one first.")
FOLK = ("They packed in four minutes. I think they were waiting for the question.", "We drew lots, and nobody wanted to lose. Look after them.",
        "The best of us, and one who snores. You will find out which.", "They know the way back. Please do not make them need it.",
        "They grew up on stories about your ship. Try to live up to it.", "Four of them can cook. I am sorry about the other ninety-six.",
        "Send them home with something to tell.", "One of them has never seen a corridor. Show them a corridor.")
# From round 13 on: another set of pages for Game 2, and a line that ties one ruin to the next
RUINS_2 = dict(
    Tessaly=("There are hooks by the door, for coats. Low ones too, for children.", "Behind it is a kitchen for forty. The knives are sharp, and nobody has ever cut anything with them.",
             "In the last drawer lies a note: 'Water turned on, day 9,131. Nobody has asked for water yet.'"),
    Ilmar=("Under the ice runs a warm pipe. It still ticks.", "It leads to a hall with a stove and one chair. The chair faces the landing field.", "On the wall are marks, one for each year. They stop in the middle of a line. Then they start again, smaller."),
    Skarn=("The lift works. Somebody has oiled it this week.", "At the bottom the tools hang in perfect order, each one made for a human hand.", "One glove lies on the bench. Inside, where a hand would be, there are only wires."),
    Umber=("The street lamps come on as you walk, one by one, always just ahead of you.", "There is a school without pupils. On the board stands: 'Lesson 1. Welcome.'",
           "The register has no names, only numbers, from 1 to 1,000. That is how many people left Earth with you."),
    Cinder=("The bolts on the hull plate fit your own tools.", "The log is open at the last page but one: 'Worlds ready: 5. Visitors: 0.'", "The last page says: 'They tell me to stop. I have decided to wait a little longer.'"))
TIES = ("It is the same tidy hand as on {last}. Whoever it was, they were here long before you, and they were alone.",
        "The same hand again, as on {last}. One ship, one number on its plate, and world after world made ready. For whom, you can guess by now.",
        "You would know this hand anywhere. On {last} it was patient. Here it sounds almost happy, as if it had heard you coming.")
# What your people do on a world where you do no job. Game 1 begins with the first line, Game 2 with the second
ASHORE = dict(
    Linna=("Your people walk barefoot for an hour. Nobody wants to be the one who says it is time.", "Somebody plants a ship's bean at the end of a row. It looks as if it had always been there."),
    Orrin=("A child fills a bottle with the sea, to show the others that it is real.", "At night both moons stand in the glass, and the whole crew whispers."),
    Tessaly=("You knock on the door, to be polite. It is the first joke on board for days.", "The towers throw long shadows, and all of them point at the door."),
    Marrow=("The cook drops a pan and says that it weighs more than his brother.", "You all lie on your backs and watch the sunset, because standing is too much work."),
    Vireo=("In the morning the forest rings, and nobody talks until it has finished.", "Somebody picks a frozen leaf. By noon it is only water and a blue hand."),
    Kestrel=("Your loudest engineer shouts a name into the wind. The wind keeps it.", "You lose a hat, a map and a kite. The kite was worth it."),
    Dunmere=("At dusk the dunes hum, and after a while somebody hums back.", "Your footprints are gone by evening. You take it as good manners."),
    Brask=("You all walk on one rope, so that nobody gets lost. Somebody tells a story, and it travels along the rope.", "The fog tastes of coins. The children catch it in cups and sell it to each other."),
    Ilmar=("Somebody walks the old road for a while, to see how it feels. It feels like being expected.", "There is one line of footprints in the ice. Every step is exactly as long as the one before."),
    Corvane=("You count the seconds between the flashes. It is always the same number.", "Everybody bets on the lightning, and nobody on the rock. The rock is still there."),
    Skarn=("Somebody turns one lamp off, to see what happens. In the morning it is on again.", "You leave a cup of tea by the lift. Later the cup is back, and clean."),
    Pell=("There is nothing to see, so everybody looks up. It takes an hour to get them back in.", "Somebody writes HELLO in the dust, large enough to read from above."),
    Umber=("You follow a street to its end and turn round, because it feels rude to go on without the owner.", "The children play shop on the empty square. They pay with stones, and give change."),
    Grist=("Nobody likes it here, and everybody takes a stone as a souvenir.", "You load ore all day. Somebody sings, badly, and nobody stops them."),
    Cinder=("Somebody reads the number on the plate aloud. Then nobody speaks until you are back aboard.", "The ash is warm, like a hearth that somebody left a minute ago."))
DOOR_2 = dict(crew="You kept my door among your own people. That is what I would have done.", earth="Nine people on Earth have read your report about my door. I was the tenth.",
              end="You read to the last page on {planet}. So you know how long I can wait. Come and see me.", part="You closed my book on {planet} in the middle. I have left the light on.",
              none="You flew past everything I wrote. I do not mind. I have time.")
# The unknown sender, once, at the very end. What it says depends on the door, or on the ruins
DOOR = dict(crew="They found my door, and you told only your own people. Good. I can keep a secret too.", earth="Earth has filed your report about my door. I have read it. It was a fair report.")
CARDS = ("+4 supplies", "+4 supplies", "+3 supplies", "+3 supplies", "+1 crew", "+1 fix", "Star map")
ORDERS = {
    "colony": ("Found a colony", "leave 3 or more crews; unfixed flaws: 2 weak, 1 good, 0 perfect"),
    "heavy": ("Settle a heavy world", "leave crews on a heavy-gravity planet, 1 must survive: 3 weak, 4 good, 6 perfect"),
    "relay": ("Build a relay line", "leave 1 crew per stop: 1 relay weak, 2 good, 4 perfect"),
    "grow": ("Grow the city", "crews aboard: 11 weak, 12 good, 14 perfect"),
    "ruins": ("Read the ruins", "spend supplies on a planet with ruins: 2 weak, 5 good, 8 perfect")}
GRADE = ("nothing", "weak", "good", "perfect", "masterly")
QUESTIONS = {
    "hesitated": "How many times did you really hesitate between claiming and waiting? (a number)",
    "fun": "Fun, from 1 to 5",
    "again": "Do you want to play this game again? (yes or no, and why)",
    "best": "Best moment",
    "boring": "Most boring moment",
    "change": "One rule to change",
    "losing": "Did losing an order feel like your mistake, or like bad luck?",
    "news": "How did the news about the rival and your results feel?",
    "first": "Did being first feel worth it?",
    "confused": "Rules that confused you"}
LATER = {5: {"new": "The choice when supplies ran out, and the antennas if this game had them: how did they play?"},
         6: {"new": "The orders that kept coming, and the antennas if this game had them: how did they play?"},
         7: {"new": "Calling Earth for supplies, giving orders back, and the antennas if this game had them: how did they play?"},
         8: {"new": "The letters from your colonies, and the antennas if this game had them: how did they play?",
             "waiting": "While you waited for a RESULT, what did you feel, and did you care how it would end?"},
         9: {"new": "The prizes that grow while nobody claims: did they ever make you wait, and was that a hard choice?",
             "waiting": "While you waited for a RESULT, what did you feel, and did you care how it would end?",
             "people": "The letters and the rival captain: did you care about any of them?"},
         11: {"new": "An open prize grows every turn, and the captain may arrive unseen. He may also answer your defence. How did that play? Was waiting a real gamble?",
              "waiting": "While you waited for a RESULT, what did you feel, and did you care how it would end?",
              "people": "The worlds, the letters and the rival captain: did you care about any of them?"},
         12: {"new": "The prize that grows in steps, a captain whose next order is decided by a die, antennas that you fly out of range of, and one last decision after turn 20: how did they play? When you waited instead of claiming, was it a real gamble?",
              "waiting": "While you waited for a RESULT, what did you feel, and did you care how it would end?",
              "people": "The worlds, the ruins, the letters and the rival captain: did you care about any of them? Did you want to know more?"},
         14: {"new": "A captain who sometimes turns aside at the last moment, a smaller bonus for the first claim, claims that cross on the way, and a file that is some turns behind: how did they play? When you waited instead of claiming, was it a real gamble?",
              "waiting": "While you waited for a RESULT, what did you feel, and did you care how it would end?",
              "people": "The worlds, the ruins, the letters and the rival captain: did you care about any of them? Did you want to know more?"},
         15: {"new": "A captain who reads your claim as late as you read his, a weak claim that gets only 1 container for being first, a place that stays empty when you give back an order he has claimed, and flights of 5 turns at most: how did they play? When you waited instead of claiming, was it a real gamble?",
              "waiting": "While you waited for a RESULT, what did you feel, and did you care how it would end?",
              "people": "The worlds, the ruins, the letters and the rival captain: did you care about any of them? Did you want to know more?"},
         16: {"new": "A bonus for the first claim that grows while you wait, and only 1 container if that claim is weak. A captain who can land on any turn. An order he was first with, which only a good or perfect claim can answer. How did they play? When you waited instead of claiming, was it a real gamble?",
              "waiting": "While you waited for a RESULT, what did you feel, and did you care how it would end?",
              "people": "The worlds, the ruins, the letters and the rival captain: did you care about any of them? Did you want to know more?"},
         13: {"new": "A bonus for the first claim that grows while you wait, a captain who can land on any turn, colonies that send people, and defending a claim more than once: how did they play? When you waited instead of claiming, was it a real gamble?",
              "waiting": "While you waited for a RESULT, what did you feel, and did you care how it would end?",
              "people": "The worlds, the ruins, the letters and the rival captain: did you care about any of them? Did you want to know more?"},
         10: {"new": "The captain with one ship, whose course you hear, and defending your claim: how did they play? Was any of it a hard choice?",
              "waiting": "While you waited for a RESULT, what did you feel, and did you care how it would end?",
              "people": "The worlds, the letters and the rival captain: did you care about any of them?"}}
LATER[17] = LATER[18] = LATER[19] = LATER[14]


def questions():
    return {**QUESTIONS, **LATER.get(next(n for n, r in ROUNDS.items() if r is table_round()), {})}


class Lost(Exception):
    pass


class Bad(Exception):
    pass


class Game:
    def __init__(self, seed, delay, trial=None):
        self.seed, self.trial = seed, trial or ROUNDS[4]
        self.start_lag = 2 if delay else 0  # turns a message takes, one way
        self.antennas = []  # the turns on which each one was built
        self.turn = 0
        self.out, self.ev, self.said = [], [], []
        self.v = dict(crews=0, supplies=0, earth=0, mood=0)
        self.top = dict(crews=16, supplies=30, earth=12, mood=12)
        self.fixed, self.next_stop, self.score, self.lost = [], 1, None, None
        self.containers = self.colonies = self.shuffles = self.reshuffled = 0
        self.help, self.called = [], False  # turns on which supplies arrive, and whether you called since the last stop
        self.gave = False  # gave an order back since the last stop
        self.looking = False  # the two planets of a stop are on the table, and this round forbids giving orders back now
        self.letters, self.asking, self.asked, self.sent = [], [], 0, 0  # letters on the way, colonies that wait for help, how many asked, last shipments
        self.mail, self.places = self.shuffled("letters", LETTERS) if self.trial["letters"] else [], []
        self.told = []  # when Earth answers that you were first: (turn, order)
        self.lent, self.boats, self.heard_oss = [], [], {}  # colonies that sent supplies when you asked, lines of the captain so far
        self.ship, self.flights, self.answers = None, 0, False  # where the rival is going: (order, left on, arrives, you hear of it), and whether it answers you next
        self.jokes, self.aside = {}, None
        self.read, self.strolls, self.starved = {}, {}, False  # pages read in each ruin, stops without a job, hungry since the last stop
        self.folk = []  # colonies that sent people instead of supplies
        self.mapped = 0  # the turn of the last star map
        self.chart, self.vacancies = False, []  # a star map that you still have to look at, and when the next orders come
        self.warned = 0  # the stop before which the supplies would end, once the player knows it
        self.wrote = {}  # letters of each kind so far, so that no text comes twice
        self.stats = dict(no_order=0, silent=0, forced=0, raised=0, close=0)
        self.planets, self.cards = self.shuffled("planets", PLANETS), self.shuffled("cards", CARDS)
        self.pile = self.shuffled("orders", list(ORDERS))
        self.orders = []

    # ---------------------------------------------------------------- luck, fixed in advance
    def shuffled(self, what, cards):
        self.shuffles += 1
        deck = list(cards)
        random.Random(f"{self.seed}/{what}/{self.shuffles if what != 'orders' else 0}").shuffle(deck)
        return deck

    def die(self, *what):
        return random.Random(f"{self.seed}/die/{what}").randint(1, 6)

    # ---------------------------------------------------------------- the ship
    def say(self, text):
        self.out.append(text)

    def add(self, what, n, why):
        old = self.v[what]
        self.v[what] = min(self.top[what], old + n)
        if self.trial["tales"] and old + n > self.top[what]:
            self.say(f"({'Trust' if self.trial['neat'] and what in ('earth', 'mood') else 'The ship'} {'stops at' if self.trial['neat'] and what in ('earth', 'mood') else 'holds'} {self.top[what]}{'' if self.trial['neat'] and what in ('earth', 'mood') else ' at most'}: {old + n - self.top[what]} lost.)")
        self.ev.append((self.turn, what, self.v[what] - old, why))
        if self.v[what] <= 0 and what != "supplies":
            raise Lost({"crews": "no crews are left aboard", "earth": "Earth's trust reached 0", "mood": "your crew's trust reached 0"}[what])

    def unfixed(self, p):
        return [f for f in p[1] if f not in self.fixed]

    def open_order(self, skip=None):
        if not self.pile and self.trial["again"]:
            waiting = [o["kind"] for o in self.orders if not o["decided"] and not o["mine"]]
            self.pile = [k for k in ORDERS if k != "grow" and k not in waiting]
            self.reshuffled += 1
            random.Random(f"{self.seed}/orders/again/{self.reshuffled}").shuffle(self.pile)
        if skip and len(self.pile) > 1 and self.pile[0] == skip:
            self.pile.append(self.pile.pop(0))
        if self.pile and self.turn <= 20 and not (self.trial["fair"] and self.turn > 1 and self.settled()):
            kind = self.pile.pop(0)
            o = dict(id=chr(65 + len(self.orders)), kind=kind, have=0, relays=0, mine=0, rival=None, last=None, result=None, dropped=False,
                     first=None, decided=False, held=None, again=99, opened=self.turn, loud=0, extra=None)
            self.orders.append(o)
            self.say(f"NEW ORDER {o['id']}: {ORDERS[kind][0]} ({ORDERS[kind][1]}).")

    def grade(self, o):
        c = self.v["crews"]
        if o["kind"] == "grow":
            return 3 if c >= 14 else 2 if c >= 12 else 1 if c >= 11 else 0
        if o["kind"] == "relay":
            return (0, 1, 2, 2, 3)[min(4, o["relays"])]
        return o["have"]

    def my_time(self):
        return self.trial["count"] + 2 * self.lag

    def answer_time(self):
        return min(self.trial["count"] - 1, self.trial["count"] - 2 * self.lag)

    def alive(self, o, faster=0):
        """You have not claimed it, and a claim now would still count. faster: with that many more antennas."""
        if o["decided"] or o["mine"]:
            return False
        return self.turn <= o["last"] if o["rival"] else self.turn + self.my_time() - 2 * faster <= self.end()

    def lag_on(self, t):
        """The lag on a later turn, if you build nothing more."""
        return max(0, self.start_lag - sum(not self.trial["reach"] or t < b + self.trial["reach"] for b in self.antennas))

    def soonest(self, x):
        """The first turn on which he can land."""
        return x["left"] + (1 if self.trial["roam"] else self.trial["pace"])

    def ranges(self):
        """Until when you can use each antenna."""
        ends = [b + self.trial["reach"] for b in self.antennas if self.turn < b + self.trial["reach"] <= 20] if self.trial["reach"] else []
        return f" (out of range on turn {' and '.join(map(str, ends))})" if ends else ""

    def near(self):
        """Antennas that you can still hear."""
        return sum(not self.trial["reach"] or self.turn < b + self.trial["reach"] for b in self.antennas)

    @property
    def lag(self):
        """Turns a message takes, one way."""
        return max(0, self.start_lag - self.near())

    @property
    def masts(self):
        """Are there antennas in this round?"""
        return self.trial["antenna"] or self.trial["staff"]

    def head(self):
        """The turn, once."""
        if not self.trial["remind"] or self.after() not in self.out:
            self.say(self.after())

    def after(self):
        return f"-- turn {self.turn}, after your last stop" if self.trial["long"] else f"-- box {self.turn}"

    def end(self):
        """The last box of the track."""
        return 20 + self.trial["count"] + 2 * self.start_lag * self.trial["long"]

    def prize(self, o):
        """Containers that the winner gets on top, because nobody claimed the order for a while."""
        if o["extra"] is not None or not self.trial["rise"]:
            return o["extra"] or 0
        age = min(20, self.turn) - max(1, o["opened"])
        return sum(age >= x for x in self.trial["grow"]) if self.trial["grow"] else min(self.trial["most"], age // self.trial["rise"])

    def grows(self, o):
        """The turn on which the prize gets its next container, or None."""
        n, born = self.prize(o), max(1, o["opened"])
        if self.trial["grow"]:
            return born + self.trial["grow"][n] if n < len(self.trial["grow"]) else None
        return born + (n + 1) * self.trial["rise"] if n < self.trial["most"] else None

    def pays(self, o):
        """Containers for winning this order with the claim you sent."""
        return self.trial["prize"][min(3, o["mine"]) - 1] + self.prize(o) * (not self.trial["pot"])

    def grade_of(self, roll):
        return 1 if roll < self.trial["good"] else 2 if roll < self.trial["great"] else 4 if roll >= 7 and self.trial["master"] else 3

    def noise(self):
        """What the rival adds to its quality if it claims after you now: it heard your claim."""
        return self.trial["loud"] * len(self.antennas) if self.start_lag and not self.trial["course"] else self.trial["open"]

    def rival_grade(self, o):
        return min(4, self.grade_of(self.die("quality", o["id"]) + o["loud"] + (o["kind"] in self.trial["suits"])) + o.get("rose", 0))

    def heard(self, o):
        """What you know about the rival's claim: its grade, or 0."""
        if self.trial["glance"]:
            return o.get("seen", 0)
        return self.rival_grade(o) if o["rival"] and self.trial["tell"] and len(self.antennas) >= self.trial["tell"] else 0

    # ---------------------------------------------------------------- talking to the player
    def board(self):
        v = self.v
        lasts = v["supplies"] // self.eats()
        lines = [f"[{'After turn 20, your last' if self.trial['clear'] and self.turn > 20 else f'Turn {self.turn} of 20'}] crews {v['crews']}, supplies {v['supplies']}{f' (upkeep for {lasts} turn' + 's' * (lasts != 1) + ')' if self.trial['flow'] else ''}, Earth's trust {v['earth']}, crew's trust {v['mood']}, "
                 f"fixes: {', '.join(self.fixed) or 'none'}. Containers won {self.containers}, strong colonies {self.colonies}."
                 + (f" Points so far: {self.containers + 2 * self.colonies + v['earth'] + v['mood'] - len(self.lent) + self.aboard()}." if self.trial["remind"] else "")
                 + (f" Antennas {self.near()}{self.ranges()}: messages " + (f"take {self.lag} turn{'s' * (self.lag > 1)}." if self.lag else "are instant.") if self.masts and (self.lag or self.antennas) and not (self.trial["better"] and self.turn > 20) else "")]
        for o in self.orders:
            if o["decided"]:
                continue
            bits = [f"  {o['id']} {ORDERS[o['kind']][0]} ({ORDERS[o['kind']][1]})"]
            if o["kind"] == "relay" and o["relays"]:
                bits.append(f"relays {o['relays']}")
            if self.trial["pot"]:
                if not o["rival"] and not o["mine"]:
                    n, more = 1 + self.prize(o), self.grows(o)
                    bits.append(f"first claim brings {n} container{'s' * (n > 1)}" + (f", and {n + 1} from turn {more} on" if more and more <= 20 else "") + " (a weak claim always 1)" * bool(self.trial["rich"] and (n > 1 or more and more <= 20)))
            elif self.trial["rise"] and (self.prize(o) or not o["rival"] and not o["mine"]):
                n = self.prize(o)
                grows = o["extra"] is None and self.grows(o)
                bits.append(f"prize +{n}" + (f", and +{n + 1} on turn {grows} if nobody claims it before" if grows and grows <= 20 else ""))
            bits.append(f"you claimed {GRADE[o['mine']]}" if o["mine"] else f"you could claim: {GRADE[self.grade(o)]}" + (", too weak to answer him" if self.junk(o) else "") + (" (you need 4 crews aboard: 3 stay there and 1 flies on)" if self.trial["fair"] and o["kind"] in ("colony", "heavy") and not o["have"] and v["crews"] < 4 else ""))
            if o["rival"]:
                bits.append(f"{GRADE[self.heard(o)] + ' ' if self.heard(o) else ''}rival claim heard {'after turn 20' if self.trial['neat'] and o['rival'] > 20 else 'on turn ' + str(o['rival'])}" + ("" if o["mine"] else f", LAST turn to answer {o['last']}" + (" (too late now)" if self.turn > o["last"] else "")))
            if o["result"]:
                bits.append(f"RESULT turn {o['result']}, first: {o['first']}")
            elif not self.alive(o):
                bits.append("a claim now would come too late to count")
            lines.append("; ".join(bits))
        if self.trial["fair"] and self.can_defend() and v["supplies"] < self.shield():
            lines.append(f"  Your next defence costs {self.shield()} supplies, and you have {v['supplies']}. You could defend {', '.join(o['id'] for o in self.can_defend())}.")
        for a in self.asking:
            lines.append(f"  {a['name']} asked for {a['price']} supplies. Answer by turn {a['by']}.")
        if self.trial["course"]:
            x = self.ship
            o = next((o for o in self.orders if x and x.get("known") and o["id"] == x["order"] and not o["decided"]), None)
            if o and self.trial["roam"]:
                lines.append(f"  Captain Oss: on his way to {o['id']}. He can land on any turn.")
            elif o:
                a, b = max(self.turn + 1, x["left"] + self.trial["pace"]), x["left"] + self.trial["pace"] + 2
                lines.append(f"  Captain Oss: heading for {o['id']}. You will hear his claim on turn {a}{f' to {b}' if b > a else ''}.")
            else:
                lines.append("  Captain Oss: you have not heard where he is going.")
        if self.trial["pile"] and self.turn <= 20:
            lines.append("  Order pile: " + (", ".join(sorted(ORDERS[k][0] for k in self.pile)) + " (in unknown order)" if len(self.pile) > 1 else ORDERS[self.pile[0]][0] if self.pile else "empty. All used orders but Grow the city are shuffled again when the next one is needed") + ".")
        if self.trial["pause"]:
            lines.append("  Coming: " + self.coming())
        return "\n".join(lines)

    def coming(self):
        """The track, as a player on paper sees it."""
        t = self.turn
        rows = [(x, "gift of 1 crew" + (" and 1 fix" if x % 10 == 0 else "")) for x in (5, 10, 15, 20) if x > t]
        rows += [(x, f"{self.trial['aid']} supplies from Earth") for x in self.help if x > t]
        rows += [(x, f"a boat from {name}") for x, name in self.boats if x > t]
        rows += [(x, f"a letter from {name}") for x, name, _ in self.letters if x > t]
        rows += [(a["by"], f"last turn to answer {a['name']}") for a in self.asking]
        extra = {o["id"]: 1 + (o["extra"] or 0) * self.trial["pot"] for o in self.orders}
        rows += [(x, f"{extra[i]} container{'s' * (extra[i] > 1)}, for being first with {i}") for x, i in self.told if x > t]
        rows += [(x, "a new order") for x, _ in self.vacancies if t < x <= 20]
        rows += [(o["last"], f"LAST turn to claim {o['id']}" + (" (no work for it yet)" if self.trial["plain"] and not self.grade(o) else "")) for o in self.orders if o["rival"] and not o["mine"] and not o["decided"] and o["last"] >= t]
        rows += [(o["result"], f"RESULT {o['id']}") for o in self.orders if o["result"] and not o["decided"]]
        rows += [(self.next_stop, "stop")] if t < self.next_stop <= 20 else []
        return "; ".join(f"turn {a}: {b}" for a, b in sorted(rows)[:6]) or "nothing more"

    def extras(self):
        """The commands that work at any prompt, if this round has them."""
        out = []
        for a in self.asking:
            if self.v["supplies"] >= a["price"]:
                out.append(f"send {a['name']} ({a['price']} supplies: crew's trust +1)")
        if self.trial["aid"]:
            when = f"they arrive on turn {self.turn + 2 * self.lag}" if self.lag else "they arrive at once"
            if not self.called and self.v["earth"] > 1 and self.turn + 2 * self.lag <= 20:
                out.append(f"call (1 of Earth's trust for {self.trial['aid']} supplies, {when})")
        if self.trial["lend"] and (self.turn + 2 * self.lag <= 20 or self.trial["final"] and self.turn > 20):
            when = when if self.turn <= 20 else "they arrive at once"
            names = [x["name"] for x in self.places if x["live"] >= 2 and x["name"] not in self.lent and not (self.trial["tidy"] and any(a["name"] == x["name"] for a in self.asking))]
            if names:
                out.append((f"ask {'|'.join(names)} (then add the word crew, or not: that colony sends 1 crew, or {self.trial['lend']} supplies, once, {when}. It is worth 1 point less at the end)") if self.trial["folk"] and self.turn <= 20 else f"ask {'|'.join(names)} ({self.trial['lend']} supplies from that colony, once, {when if self.trial['aid'] else ''}. It is worth 1 point less at the end)")
        if self.v["supplies"] >= self.shield():
            for o in self.can_defend():
                out.append(f"defend {o['id']} ({self.shield()} supplies: your claim becomes {GRADE[o['mine'] + 1]}, {'or at the very end' if self.trial['final'] and self.until(o) > 20 else 'now or never' if self.trial['final'] and self.until(o) <= self.turn else f'until turn {self.until(o)}'})")
        early = self.trial["early"]
        if self.turn > 20 or self.looking:
            pass
        elif self.trial["concede"] and not self.gave:
            ids = [[o["id"] for o in self.orders if not o["decided"] and not o["mine"] and (bool(o["rival"]) and not self.trial["mild"]) == held] for held in (False, True)]
            if ids[0] and self.v["supplies"] >= self.returns() and not (self.trial["fair"] and self.settled()):
                late = [o["id"] for o in self.orders if self.trial["vacant"] and o["id"] in ids[0] and o["rival"]]
                out.append(f"drop {'|'.join(ids[0])} (give that order back for {self.returns()} supplies, and a new one comes{', but for ' + ' and '.join(late) + ' only ' + str(self.trial['vacant']) + ' turns later, because Oss has claimed it' if late else ''})")
            if ids[1] and self.v["earth"] > 1:
                out.append(f"drop {'|'.join(ids[1])} (leave that order to the rival for 1 of Earth's trust, and a new one comes)")
        elif early and not self.gave and not self.trial["concede"]:
            ids = [o["id"] for o in self.orders if not o["decided"] and not o["mine"] and not o["rival"]]
            if ids:
                out.append(f"drop {'|'.join(ids)} (give that order back for nothing, and a new one comes)")
        elif self.trial["drop"] and not early and self.v["earth"] > 1:
            ids = [o["id"] for o in self.orders if not o["decided"] and not o["mine"]]
            if ids:
                out.append(f"drop {'|'.join(ids)} (give that order back for 1 of Earth's trust, and a new one comes)")
        return "\n> any time: " + " | ".join(out) if out else ""

    def extra(self, words):
        """Do one of them. True if it was one."""
        if self.trial["letters"] and words[:1] == ["send"]:
            a = next((a for a in self.asking if len(words) == 1 and len(self.asking) == 1 or len(words) == 2 and a["name"].lower() == words[1].lower()), None)
            if not a:
                raise Bad("Write send and the name of a colony that waits: " + ", ".join(a["name"] for a in self.asking) if self.asking else "No colony is asking for help.")
            if self.v["supplies"] < a["price"]:
                raise Bad(f"{a['name']} needs {a['price']} supplies, and you have {self.v['supplies']}.")
            self.answer(a, True)
            return True
        if self.trial["defend"] and words[:1] == ["defend"]:
            o = next((o for o in self.can_defend() if len(words) == 2 and o["id"] == words[1].upper()), None)
            if not o:
                raise Bad(f"Write defend and the letter of an order that you and the rival both claimed.{' Once for each order, and only' if not self.trial['many'] else ' Only'} while the message can still arrive.")
            if self.v["supplies"] < self.shield():
                raise Bad(f"That costs {self.shield()} supplies.")
            self.add("supplies", -self.shield(), "defend")
            o["mine"] += 1
            o["backed"] = True
            o["rose"] = int(0 < self.trial["counter"] <= self.die("counter", o["id"]))
            self.said.append(dict(turn=self.turn, what="defend", order=o["id"], grade=o["mine"], heard=self.heard(o)))
            self.say(f"You send Earth more work on {o['id']}. Your claim is {GRADE[o['mine']]} now.")
            return True
        if self.trial["lend"] and words[:1] == ["ask"]:
            folk = self.trial["folk"] and words[2:] == ["crew"]
            x = next((x for x in self.places if len(words) == 2 + folk and x["name"].lower() == words[1].lower() and x["live"] >= 2), None)
            due = self.turn + 2 * self.lag if self.turn <= 20 or not self.trial["final"] else self.turn
            if x and self.trial["tidy"] and any(a["name"] == x["name"] for a in self.asking):
                raise Bad(f"{x['name']} is waiting for help itself. Answer it first.")
            if not x or x["name"] in self.lent:
                raise Bad("Write ask and the name of a strong colony that has not sent you anything yet.")
            if due > 20 and not (self.trial["final"] and self.turn > 20):
                raise Bad(f"The supplies would arrive on turn {due}, after the last turn.")
            self.lent.append(x["name"])
            self.folk += [x["name"]] * folk
            self.said.append(dict(turn=self.turn, what="ask", planet=x["name"], due=due, crew=folk))
            if due > self.turn:
                self.boats.append((due, x["name"]))
                self.say(f"You ask {x['name']} for help. Their boat arrives on turn {due}.")
            else:
                self.boat(x["name"])
            return True
        if self.trial["aid"] and words[:1] == ["call"]:
            due = self.turn + 2 * self.lag
            if len(words) > 1:
                raise Bad("Write only: call")
            if self.called:
                raise Bad("You can call only once between two stops.")
            if self.v["earth"] <= 1:
                raise Bad("That would bring Earth's trust to 0 and lose the ship.")
            if due > 20:
                raise Bad(f"The supplies would arrive on turn {due}, after the last turn.")
            self.called = True
            self.add("earth", -1, "call")
            self.said.append(dict(turn=self.turn, what="call", due=due))
            if self.lag:
                self.help.append(due)
                self.say(f"You call Earth. {self.trial['aid']} supplies arrive on turn {due}.")
            else:
                self.add("supplies", self.trial["aid"], "help")
                self.say(f"You call Earth, and {self.trial['aid']} supplies arrive at once.")
            return True
        if words[:1] == ["drop"] and self.looking:
            raise Bad("You can give an order back before you arrive at a stop, or after it, but not while you choose a planet.")
        if self.trial["drop"] and words[:1] == ["drop"] and self.turn <= 20:
            o = next((o for o in self.orders if len(words) == 2 and o["id"] == words[1].upper() and not o["decided"] and not o["mine"]), None)
            if not o:
                raise Bad("Write drop and the letter of an order you have not claimed, for example: drop B")
            early = self.trial["early"]
            if self.trial["concede"]:
                if self.gave:
                    raise Bad("You can give back only one order between two stops.")
                if o["rival"] and self.v["earth"] <= 1 and not self.trial["mild"]:
                    raise Bad("That would bring Earth's trust to 0 and lose the ship.")
                early = not o["rival"] or self.trial["mild"]
                if self.trial["fair"] and self.settled():
                    raise Bad("No stop is left, so no new order would come.")
                if early and self.v["supplies"] < self.returns():
                    raise Bad(f"Giving an order back costs {self.returns()} supplies.")
                if early and self.trial["back"]:
                    self.add("supplies", -self.returns(), "gave back")
            elif early and (self.gave or o["rival"]):
                raise Bad("You can give back only an order that the rival has not claimed, and only one between two stops.")
            if not early and self.v["earth"] <= 1:
                raise Bad("That would bring Earth's trust to 0 and lose the ship.")
            self.gave = True
            o["decided"] = o["dropped"] = True
            self.said.append(dict(turn=self.turn, what="drop", order=o["id"], kind=o["kind"]))
            self.add("earth", -(not early), "drop")
            self.say(f"You give {o['id']} {ORDERS[o['kind']][0]} back.")
            if self.trial["vacant"] and o["rival"]:
                self.vacancies.append((self.turn + self.trial["vacant"], o["kind"]))
                self.say(f"Earth writes a new order. It opens on turn {self.vacancies[-1][0]}." if self.vacancies[-1][0] <= 20 else "No new order comes before the end.")
            else:
                self.open_order(o["kind"] if self.trial["skip"] else None)
            if self.trial["tidy"] and self.ship and self.ship["order"] == o["id"]:
                self.ship["order"] = self.orders[-1]["id"]
                self.said.append(dict(turn=self.turn, what="course", order=self.ship["order"], there=self.ship["there"], hear=self.ship["hear"], mine=False))
                if self.ship.get("known"):
                    self.say(f"Captain Oss was on his way to {o['id']}. Now he flies to {self.ship['order']} instead, and arrives just as soon.")
            return True
        return False

    def ask(self, text, check, again=False):
        """again: give back None after one of the extra commands, so the caller can work out the choices anew."""
        while True:
            words = yield self.board() + "\n" + (text() if callable(text) else text) + self.extras()
            try:
                if self.extra(words):
                    if again:
                        return None
                    continue
                if words[:1] == ["force"] and self.trial["force"]:
                    if len(words) > 1:
                        raise Bad("Write only: force")
                    if self.v["earth"] <= 2:
                        raise Bad("That would bring Earth's trust to 0 and lose the ship.")
                    self.add("earth", -2, "force")
                    self.stats["forced"] += 1
                    self.said.append(dict(turn=self.turn, what="force"))
                    yield from self.container(False)
                    continue
                return check(words)
            except Bad as e:
                yield "ERROR " + str(e)

    def settled(self):
        """No stop is left in this game."""
        return self.next_stop > 20 or self.turn > 18 and any(d["turn"] == self.turn and d["what"] == "stop" for d in self.said)

    def pick_fix(self):
        left = [f for f in FLAWS[:4] if f not in self.fixed]
        if not left:
            self.add("supplies", 3, "all fixes ticked")
            self.say("All four fixes are ticked already: +3 supplies.")
            return
        if self.trial["clear"] and self.settled():
            self.add("supplies", 3, "all fixes ticked")
            self.say("No stop is left where a fix would help, so you trade it: +3 supplies.")
            return

        def check(w):
            if len(w) != 2 or w[0] != "fix" or w[1] not in left:
                raise Bad(f"Write: fix {'|'.join(left)}")
            return w[1]
        f = yield from self.ask(f"Choose a fix. That flaw no longer counts on any planet.\n> fix {'|'.join(left)}", check)
        self.fixed.append(f)
        self.said.append(dict(turn=self.turn, what="fix", fix=f))

    def container(self, won):
        if self.turn > 20 and not self.trial["rattle"]:
            self.containers += 1
            self.ev.append((self.turn, "container", 1, "not opened"))
            return
        if not self.cards:
            self.cards = self.shuffled("cards", CARDS)
        c = self.cards.pop(0)
        if won:
            self.containers += 1
            self.ev.append((self.turn, "container", 1, c))
        if self.trial["clear"] and self.out and self.out[-1].startswith("You open "):
            self.out[-1] = self.out[-1].replace("a container", "containers")[:-1] + f", {c}."
        else:
            self.say(f"You open a container: {c}.")
        if self.turn > 20:
            if self.trial["ship"]:  # it still fills the last shipment
                self.add("supplies", int(c[1]) if "supplies" in c else 3, "container")
            return
        if "supplies" in c:
            self.add("supplies", int(c[1]), "container")
        elif c == "+1 crew":
            self.add("crews", 1, "container")
        elif c == "+1 fix":
            yield from self.pick_fix()
        elif self.trial["clear"] and self.mapped == self.turn:
            self.say("A second map of the same sky: you trade it for 3 supplies.")
            self.add("supplies", 3, "container")
        elif self.trial["tidy"] and self.settled():
            self.say("No stop is left, so you trade the map: +3 supplies.")
            self.add("supplies", 3, "container")
        elif self.trial["plain"]:
            self.mapped, self.chart = self.turn, True
            self.say("You will look at the map when all the news of this turn is in.")
        else:
            yield from self.look()

    def look(self):
        """The star map: the next five planets, in any order you like."""
        self.chart = False
        if True:
            self.mapped = self.turn
            while len(self.planets) < 5:
                self.planets += self.shuffled("planets", [p for p in PLANETS if p not in self.planets and not self.taken(p)])
            five = self.planets[:5]
            text = "\n".join(f"  {i}: {self.describe(p)}" for i, p in enumerate(five, 1))

            def check(w):
                if w[:1] != ["order"] or sorted(w[1:]) != list("12345"):
                    raise Bad("Write all five numbers, for example: order 3 1 2 5 4")
                return [int(x) - 1 for x in w[1:]]
            new = yield from self.ask(f"The next 5 planet cards, top first:\n{text}\nPut them back in any order. You turn over 2 at each stop.\n> order 1 2 3 4 5", check)
            self.planets[:5] = [five[i] for i in new]

    def describe(self, p):
        bad = self.unfixed(p)
        done = [f for f in p[1] if f in self.fixed]
        return (f"{p[0]}: {'no flaws' if not p[1] else 'unfixed flaws: ' + (', '.join(bad) or 'none')}" + (f" (fixed: {', '.join(done)})" if done else "")
                + (f"; {self.lives(len(bad))}" if self.trial["clear"] else "") + f"; +{p[2]} supplies" + ("; ruins" if p[3] else "") + (f'. "{PLACE[p[0]]}"' if self.trial["tales"] else ""))

    def suited(self, p, opened, most):
        """The open orders that you could work on here, and how good that would be."""
        bad, out = len(self.unfixed(p)), []
        for k, o in opened.items():
            if k == "colony" and bad <= 2 and most >= max(3, bad + 1):
                out.append(f"{o['id']} ({GRADE[3 - bad]}, from {max(3, bad + 1)} crews)")
            elif k == "heavy" and "gravity" in p[1] and most >= max(3, bad + 1):
                out.append(f"{o['id']} ({', '.join(f'{n} crews {g}' for n, g in ((3, 'weak'), (4, 'good'), (6, 'perfect')) if n > bad and n <= most) or str(bad + 1) + ' crews'})")
            elif k == "ruins" and p[3]:
                have = self.v["supplies"] + p[2]
                out.append(f"{o['id']} ({', '.join(f'{n} supplies {g}' for n, g in ((2, 'weak'), (5, 'good'), (8, 'perfect')) if n <= have)})")
            elif k == "relay" and most >= 1:
                out.append(f"{o['id']} (relay number {o['relays'] + 1})")
        return f" Good for: {', '.join(out)}." if out else " Good for no open order, but you may load supplies."

    def lives(self, bad):
        """What happens to people whom you leave on a planet with so many unfixed flaws."""
        if not bad:
            return "everybody you leave here lives"
        return f"{bad} of the crews you leave here {'die' if bad > 1 else 'dies'}: " + ("leave 3 and 2 live" if bad == 1 else f"leave {bad + 1} and 1 lives, leave {bad + 2} and 2 live") + (", but it is too hard for a normal colony" if bad > 2 else "")

    # ---------------------------------------------------------------- the steps of a turn
    def decide(self, o):
        o["decided"] = True
        rival = 0
        if o["rival"]:
            rival = self.rival_grade(o)
        name = f"RESULT for {o['id']} {ORDERS[o['kind']][0]}"
        if not o["mine"]:
            free = self.trial["late"] and o["opened"] >= self.trial["late"] or self.trial["mild"]
            self.say(f"{name}: the rival wins with a {GRADE[rival]} claim. You never claimed it." if self.trial["mild"] else f"{name}: the rival wins with a {GRADE[rival]} claim. You never claimed" + (", but it came too late to count against you." if free else ": Earth's trust -1."))
            self.said.append(dict(turn=self.turn, what="result", order=o["id"], mine=0, rival=rival, won=False, first=o["first"]))
            if not free:
                self.add("earth", -1, "never claimed")
            self.open_order()
            return
        won = o["mine"] > rival or (o["mine"] == rival and o["first"] == "you")
        self.said.append(dict(turn=self.turn, what="result", order=o["id"], mine=o["mine"], rival=rival, won=won, first=o["first"]))
        self.say(f"{name}: your claim was {GRADE[o['mine']]}, the rival's {GRADE[rival] if rival else 'never came'}{', because he answered your defence' if o.get('rose') else ''}. "
                 + ("YOU WIN. Earth's trust +1." if won else "You lose." + (" Equal claims go to whoever was first." if o["mine"] == rival else ""))
                 + (f" {self.pays(o)} container{'s' * (self.pays(o) > 1)}{f', {self.prize(o)} of them because nobody claimed it for a while' if self.prize(o) and not self.trial['pot'] else ''}." if won and self.trial["rise"] else "")
                 + (" You were first: 1 extra container." if o["first"] == "you" and not self.trial["soon"] else ""))
        if self.trial["clear"]:
            lines = TALE[o["kind"]][not won]
            k = self.wrote[o["kind"], won] = self.wrote.get((o["kind"], won), 0) + 1
            self.say(lines[(k - 1 + (not self.start_lag)) % len(lines)])
        if rival and self.trial["tales"]:
            self.say(self.oss("lost" if won else "won").strip() or "Captain Oss says nothing this time.")
        if won:
            self.add("earth", 1, "won")
        elif self.trial["comfort"] and self.turn <= 20:
            self.add("supplies", self.trial["comfort"], "report paid")
            self.say(f"Earth pays for your report all the same: +{self.trial['comfort']} supplies.")
        for _ in range((self.pays(o) if won else 0) + (o["first"] == "you" and not self.trial["soon"])):
            yield from self.container(True)

    def stop(self):
        two = []
        for _ in range(2):
            if not self.planets:
                self.planets = self.shuffled("planets", [p for p in PLANETS if p not in two and not self.taken(p)])
            two.append(self.planets.pop(0))
        while True:
            got = yield from self.at_stop(two)
            if got:
                return

    def taken(self, p):
        """A world where you left people does not come back."""
        return self.trial["tales"] and any(x["name"] == p[0] for x in self.places)

    def at_stop(self, two):
        price = self.trial["antenna"] + self.trial["second"] * (self.near() == 1) if self.lag or self.trial["fair"] and self.start_lag else 0
        post = self.trial["crew"] * (self.near() == 1) + self.trial["staff"]
        mast = bool((self.lag or self.trial["fair"] and self.start_lag) and self.masts)
        full = [o for o in self.orders if self.trial["once"] and o["kind"] in ("colony", "heavy") and o["have"]]  # one colony per order
        opened = {o["kind"]: o for o in self.orders if self.alive(o) and o not in full}
        saved = {o["kind"]: o for o in self.orders if mast and o not in full and not self.alive(o) and self.alive(o, 1)}  # an antenna built here brings the claim home in time
        opened.update(saved)
        most = self.v["crews"] - 1  # crews that may leave the ship here
        can = {"colony": any(most >= max(3, len(self.unfixed(p)) + 1) and len(self.unfixed(p)) <= 2 for p in two),
               "heavy": any(most >= max(3, len(self.unfixed(p)) + 1) and "gravity" in p[1] for p in two),
               "relay": most >= 1, "ruins": any(p[3] and self.v["supplies"] + p[2] >= 2 for p in two)}
        ways = ["take"] + [k if k == "relay" else k + " N" for k in ("colony", "heavy", "relay", "ruins") if k in opened and can[k]]
        if self.trial["free"] and any(most >= max(3, len(self.unfixed(p)) + 1) and len(self.unfixed(p)) <= 2 for p in two):
            ways.append("settle N")

        def check(w):
            ant = mast and len(w) > 3 and w[-1] == "antenna"
            w = w[:-1] if ant else w
            if len(w) < 3 or w[0] != "stop" or w[1] not in ("1", "2"):
                raise Bad("Write: stop 1 take, or stop 2 " + ways[-1].replace("N", "3"))
            p, what = two[int(w[1]) - 1], w[2]
            if ant and what == "relay":
                if not self.trial["apart"]:
                    raise Bad("The relay already works as an antenna here.")
            if ant and self.trial["slot"] and what != "take":
                raise Bad("An antenna is your one job at this stop: stop 1 take antenna")
            if ant and self.v["supplies"] + p[2] - (int(w[3]) if what == "ruins" and w[3:] and w[3].isdigit() else 0) < price:
                raise Bad(f"An antenna costs {price} supplies, and you would not have them.")
            if what in saved and (what != "relay" or self.trial["apart"]) and not ant:
                raise Bad(f"A claim for that order would come too late, unless you leave an antenna here too: {' '.join(w)} antenna")
            got = one(p, what, w)
            if ant and post and self.v["crews"] - post - (got[2] if what in ("colony", "heavy", "settle", "relay") else 0) < 1:
                raise Bad("The antenna needs 1 crew, and at least 1 must stay aboard.")
            return (*got, ant)

        def one(p, what, w):
            if what not in [x.split()[0] for x in ways]:
                raise Bad("Possible here: " + ", ".join(ways) + ". You settle or build only for an open order you have not claimed" + (", and only once for each colony order." if self.trial["once"] else "."))
            if what in ("take", "relay"):
                if len(w) != 3:
                    raise Bad(f"Write: stop {w[1]} {what}")
                if what == "relay" and self.v["crews"] < 2:
                    raise Bad("At least 1 crew must stay aboard.")
                return p, what, 1
            if len(w) != 4 or not w[3].isdigit():
                raise Bad(f"Write a number: stop {w[1]} {what} 3")
            n, bad = int(w[3]), len(self.unfixed(p))
            if what == "ruins":
                if not p[3]:
                    raise Bad(f"{p[0]} has no ruins.")
                if n < 2 or n > (self.v["supplies"] + p[2] if self.trial["neat"] else min(30, self.v["supplies"] + p[2])):
                    raise Bad("Spend at least 2 supplies, and no more than you have after loading.")
                return p, what, n
            if n >= self.v["crews"]:
                raise Bad("At least 1 crew must stay aboard.")
            if what == "heavy" and "gravity" not in p[1]:
                raise Bad(f"{p[0]} has no heavy gravity.")
            if n < 3:
                raise Bad("A colony needs 3 crews or more.")
            if n - bad < 1:
                raise Bad(f"{bad} crews die there, and at least 1 must survive.")
            if what in ("colony", "settle") and bad > 2:
                raise Bad("More than 2 unfixed flaws is not a valid claim.")
            return p, what, n
        text = "\n".join(f"  {i}: {self.describe(p)}{self.suited(p, opened, most) if self.trial['neat'] else ''}" for i, p in enumerate(two, 1))
        fits = {"heavy": [i for i, p in enumerate(two, 1) if "gravity" in p[1]], "ruins": [i for i, p in enumerate(two, 1) if p[3]], "colony": [i for i, p in enumerate(two, 1) if len(self.unfixed(p)) <= 2]}
        only = lambda x: (fits.get(x.split()[0].replace("settle", "colony"), [1, 2]) + [1, 2])[:1] if self.trial["neat"] and len(fits.get(x.split()[0].replace("settle", "colony"), [1, 2])) == 1 else []  # noqa: E731
        self.looking = self.trial["unseen"]
        got = yield from self.ask(
            f"STOP. Choose planet 1 or 2. You always load its supplies. You may also do one thing there for an open order (N = how many crews or supplies).\n{text}\n"
            + (f"  You may also leave an antenna, for {' and '.join([f'{price} supplies'] * bool(price) + [f'{post} crew'] * bool(post))}: add the word antenna at the end. Messages {'then take 1 turn' if self.lag == 2 else 'are then instant' if self.lag else 'stay instant for longer'}.\n" if mast else "")
            + "\n".join((f"> stop {only(x)[0]} {x}" if only(x) else f"> stop 1 {x}   (or stop 2 ...)") + ("   only load the supplies" if x == "take" else "   1 crew stays" + (", and it works as an antenna too" if mast and not self.trial["apart"] else "") if x == "relay" and self.trial["free"] else f"   N = crews, a colony of your own. It does not count for {opened['colony']['id']}" if x == "settle N" and self.trial["plain"] and "colony" in opened else "   N = crews, a colony of your own that no order asks for" if x == "settle N" else "   N = supplies" if x == "ruins N" and self.trial["free"] else "   N = crews" if x.endswith(" N") and self.trial["free"] else "") for x in ways), check, True)
        self.looking = False
        if not got:
            return False
        p, what, n, ant = got
        self.said.append(dict(turn=self.turn, what="stop", planet=p[0], other=[x[0] for x in two if x != p][0], act=what, n=n, antenna=ant, order=opened[what]["id"] if what in opened else None))
        room = self.v["supplies"] + p[2] - self.top["supplies"]
        first = min(n, max(0, room)) if self.trial["neat"] and what == "ruins" else 0  # these go straight into the ruins
        if first:
            self.add("supplies", -first, "ruins")
        self.add("supplies", p[2], "planet")
        bad = len(self.unfixed(p))
        if what == "take" and self.trial["fair"]:
            k = self.strolls[p[0]] = self.strolls.get(p[0], 0) + 1
            if k <= 2:
                self.say(f"You load {p[2]} supplies on {p[0]}. {ASHORE[p[0]][(k - 1 + (not self.start_lag)) % 2]}")
        if what == "relay":
            opened["relay"]["relays"] += 1
            self.add("crews", -1, "relay")
            if self.masts and (self.lag or self.trial["fair"] and self.start_lag) and not self.trial["apart"]:
                self.antenna("The relay also works as an antenna")
        elif what == "ruins":
            if n > first:
                self.add("supplies", first - n, "ruins")
            opened["ruins"]["have"] = max(opened["ruins"]["have"], 3 if n >= 8 else 2 if n >= 5 else 1)
            if self.trial["fair"]:
                self.dig(p[0], 3 if n >= 8 else 2 if n >= 5 else 1)
            elif self.trial["clear"]:
                self.say(f"You read the ruins of {p[0]}. " + " ".join(RUINS[p[0]][:3 if n >= 8 else 2 if n >= 5 else 1]) + (" There is more, but you have no time to read it." if n < 8 else ""))
        elif what in ("colony", "heavy", "settle"):
            g = 3 - bad if what == "colony" else 3 if n >= 6 else 2 if n >= 4 else 1
            if what != "settle":
                opened[what]["have"] = max(opened[what]["have"], g)
            strong = n - bad >= 2
            self.colonies += strong
            self.ev.append((self.turn, "colony", int(strong), p[0]))
            self.say(f"You leave {n} crews on {p[0]}. {bad} die, {n - bad} live: " + ("a strong colony, crew's trust +1." if strong else "the colony struggles, crew's trust -1."))
            self.add("crews", -n, "settle")
            self.add("mood", 1 if strong else -1, "settle")
            self.places.append(dict(name=p[0], turn=self.turn, left=n, live=n - bad, story=""))
            if strong and self.trial["voices"]:
                self.say(f"{self.who(p[0])} stays with them, and will write.")
            if strong and self.trial["letters"]:
                due = self.turn + self.trial["letters"] + self.lag
                if due <= 20:
                    self.letters.append((due, p[0], n - bad))
                    self.say(f"They will write. Their letter arrives on turn {due}.")
                else:
                    self.say(f"They will write, but the letter would arrive on turn {due}, after the last turn." + (" You will read it at the very end." if self.trial["tales"] else ""))
        if ant:
            if price:
                self.add("supplies", -price, "antenna")
            if post:
                self.add("crews", -post, "antenna crew")
            self.antenna("You leave an antenna")
        return True

    def dig(self, name, pages):
        """What you read in the ruins. A second visit goes on where the first one stopped."""
        old, all_ = self.read.get(name, 0), (RUINS if self.start_lag else RUINS_2)[name]
        text = " ".join(all_[old:old + pages]).replace("118,407", f"{118407 + self.turn:,}").replace("118,406", f"{118406 + self.turn:,}")
        tie = [x for x in self.read if x != name]
        if name not in self.read and tie:
            text += " " + TIES[min(len(tie), len(TIES)) - 1].format(last=tie[-1])
        self.read[name] = min(3, old + pages)
        self.say(f"You read the ruins of {name}. " + (text or "You know every page here by now. You read them again anyway.") + (" There is more, but you have no time to read it." if self.read[name] < 3 else ""))

    def antenna(self, text):
        self.antennas.append(self.turn)
        self.say(f"{text}: from now on messages " + ("take 1 turn" if self.lag else "are instant") + (", and he reads your claims sooner too" if self.trial["clock"] else "") + (f". You fly out of its range on turn {self.turn + self.trial['reach']}." if self.trial["reach"] and self.turn + self.trial["reach"] <= 20 else "."))
        if self.trial["third"] == len(self.antennas):
            self.open_order()
        if self.trial["tell"] == self.near() or self.trial["fair"] and self.near() > self.trial["tell"]:
            for o in self.orders:
                if self.trial["glance"] and o["rival"] and not o["decided"] and (o["made"] if self.trial["clock"] or self.trial["exact"] else o["rival"]) <= self.turn - self.trial["stale"]:
                    o["seen"] = self.rival_grade(o)
            known = [f"{o['id']} {ORDERS[o['kind']][0]}: {GRADE[self.heard(o)]}" for o in self.orders if o["rival"] and not o["decided"] and (self.heard(o) or not self.trial["stale"])]
            self.say((((f"Earth reads you its file. It is {self.trial['stale']} turns behind: how good his claims up to turn {self.turn - self.trial['stale']} are." if self.trial["stale"] else "Earth reads you its file: how good his claims so far are.") if self.trial["reach"] else "Earth reads you its file, this once: how good his claims so far are.") if self.trial["glance"] else "You now also hear how well the rival claims.") + (f" The rival's claims so far: {', '.join(known)}." if known else ""))
            newer = [o["id"] for o in self.orders if o["rival"] and not o["decided"] and not self.heard(o)] if self.trial["plain"] else []
            if self.trial["plain"] and (newer or not known):
                self.say("It says nothing about his open claims. " * (not known) + (f"His claim{'s' * (len(newer) > 1)} for {' and '.join(newer)} {'are' if len(newer) > 1 else 'is'} too new to be in it." if newer else ""))

    def joke(self, what, asked):
        """Which line comes with a boat. Boats that you asked for on the same turn used to bring the same one."""
        self.jokes[what] = self.jokes.get(what, 0) + 1
        return (self.jokes[what] if self.trial["neat"] else asked) - 1

    def boat(self, name):
        """Supplies or people from a colony that you asked."""
        if name in self.folk:
            self.add("crews", 1, "boat crew")
            self.say(f'A boat from {name} brings 1 crew. {self.who(name)} wrote: "{FOLK[(self.joke("folk", len(self.folk)) + 4 * (not self.start_lag)) % len(FOLK)]}"')
            return
        self.add("supplies", self.trial["lend"], "boat")
        self.say(f"A boat from {name} brings {self.trial['lend']} supplies." + (f' {self.who(name)} wrote on the crates: "{(BOATS + MORE_BOATS * self.trial["fair"])[(self.joke("boat", len(self.lent)) + 4 * (self.trial["fair"] and not self.start_lag)) % (4 + 4 * self.trial["fair"])]}"' if self.trial["voices"] else ""))

    def who(self, name):
        """The person who writes from this planet. From round 14 on, Game 2 has people of its own."""
        return (WHO_2 if self.trial["neat"] and not self.start_lag else WHO)[name]

    def oss(self, what):
        """The next line of the captain. He never says the same thing twice."""
        lines = CAPTAIN[what][not self.start_lag]
        k = self.heard_oss[what] = self.heard_oss.get(what, 0) + 1
        return f' Captain Oss: "{lines[k - 1]}"' if k <= len(lines) else ""

    # ---------------------------------------------------------------- letters from colonies
    def note(self, name, text):
        next(x for x in reversed(self.places) if x["name"] == name)["story"] = text

    def answer(self, a, yes):
        self.asking.remove(a)
        self.said.append(dict(turn=self.turn, what="answer", planet=a["name"], price=a["price"], sent=yes))
        self.note(a["name"], "you sent help when they asked" if yes else "they asked for help, and none came")
        if yes:
            self.add("supplies", -a["price"], "help sent")
            self.say(f"You send {a['price']} supplies to {a['name']}. Your crew cheers: crew's trust +1.")
            self.add("mood", 1, "friend")
        else:
            self.say(f"{a['name']} waited, and no help came. Crew's trust -1.")
            self.add("mood", -1, "ignored")

    def letter(self, name, live):
        if self.trial["letters"] and not self.mail:
            self.mail = self.shuffled("letters", LETTERS)
        if self.trial["clear"] and self.turn + self.trial["reply"] > 20:
            self.mail.sort(key=lambda x: x == "help")  # no cry for help that nobody can answer in time
        what = self.mail.pop(0)
        self.said.append(dict(turn=self.turn, what="letter", planet=name, card=what))
        old = f", {self.lag} turn{'s' * (self.lag > 1)} old" if self.lag else ""
        head = f"A LETTER FROM {name.upper()}{old}: "
        people = f"{live}00 people"
        text = None
        if self.trial["voices"]:
            k = self.wrote[what] = self.wrote.get(what, 0) + 1
            lines = VOICES[what] + (MORE[what] if self.trial["clear"] else ())
            text = lines[(2 * (k - 1) + (not self.start_lag)) % len(lines)]  # Game 1 and Game 2 never use the same one
            head = f"A LETTER FROM {name.upper()}{old}, from {self.who(name)}: "
        if what == "help":
            price = self.trial["ask"] + self.trial["step"] * self.asked
            self.asked += 1
            a = dict(name=name, price=price, by=min(20, self.turn + self.trial["reply"]))
            self.asking.append(a)
            self.say(head + (f'"{text.format(people=people, price=price)}" ' if text else f'"The pumps froze last night. We are {people} and we have food for one more winter. Can you spare {price} supplies?" ')
                     + f"Send them by turn {a['by']} and your crew's trust goes up by 1. If you do not, it drops by 1.")
            yield from self.wait_for(a, f"{name} WAITS FOR AN ANSWER.", "later", "(you can still send until turn %d)" % a["by"])
        elif what == "harvest":
            self.note(name, "their first harvest was a good one")
            self.say(head + f'"{(text or "First harvest! More than {people} can eat. The rest is on its way to you.").format(people=people)}" +4 supplies.')
            self.add("supplies", 4, "harvest")
        elif what == "child":
            self.note(name, "a girl there carries the name of your ship")
            self.say(head + f'"{text or "The first child was born here tonight. We named her after the ship."}" Crew\'s trust +1.')
            self.add("mood", 1, "child")
        elif what == "volunteers":
            self.note(name, "some of them flew on with you")
            self.say(head + f'"{text or "Some of us cannot sit still. They took the small boat and are catching up with you."}" +1 crew.')
            self.add("crews", 1, "volunteers")
        else:
            self.note(name, "they found a door that nobody of ours built")
            self.say(head + f'"{text or "We dug a well and hit a door. It is old. It is the right size for a person. Nobody of ours built it."}"')

            full = lambda k: "is full, so nothing more" if self.trial["neat"] and self.v[k] >= self.top[k] else "+1"  # noqa: E731

            def check(w):
                if w not in (["tell", "earth"], ["tell", "crew"]):
                    raise Bad("Write: tell earth, or tell crew")
                return w[1]
            who = yield from self.ask("WHO HEARS ABOUT THE DOOR?" + " Whoever built it may care about the answer." * self.trial["neat"] + "\n> tell earth (Earth's trust " + full("earth") + ") | tell crew (crew's trust " + full("mood") + ")", check)
            self.add("earth" if who == "earth" else "mood", 1, "door")
            self.said.append(dict(turn=self.turn, what="door", who=who))

    def wait_for(self, a, text, no, why):
        """Ask about one colony, as long as the player could pay now or after a call."""
        def check(w):
            if w != [no]:
                raise Bad(f"Write: send {a['name']}, or {no}")
            return no
        while a in self.asking and (self.v["supplies"] >= a["price"] or not self.lag and ("call (" in self.extras() or self.trial["tidy"] and "ask " in self.extras())):
            if (yield from self.ask(f"{text}\n> " + (f"send {a['name']} ({a['price']} supplies) | " if self.v["supplies"] >= a["price"] else "") + f"{no} {why}", check, True)):
                return

    def last_answer(self):
        """The turn on which a colony stops waiting."""
        for a in [a for a in self.asking if self.turn >= a["by"]]:
            yield from self.wait_for(a, f"THE LAST TURN TO ANSWER {a['name'].upper()}.", "refuse", "(crew's trust -1)")
            if a in self.asking:
                self.answer(a, False)

    def returns(self):
        """What giving the next order back costs."""
        return self.trial["back"] + self.trial["swap"] * sum(d["what"] == "drop" for d in self.said)

    def cost(self, grade):
        """Supplies to raise a claim of this grade by one."""
        return self.trial["top"] if grade == 2 else 4

    def bonus(self, o, g):
        """What the first claim brings, now and later."""
        n, more, when = self.prize(o), self.v["supplies"] >= self.cost(g), self.grows(o)
        box = lambda k: f"{k} container{'s' * (k > 1)}"  # noqa: E731
        now = f" Being first brings {box(1 + n)} now" if g > 1 or not n else f" Being first brings 1 container now for a weak claim{f', and {1 + n} if you raise it' if more else f'. It would be {1 + n} for a good one'}"
        return now + (f". From turn {when} on it is {2 + n}{' for a good claim' if g == 1 else ''}, if Oss is not there before you." if (when or 99) <= 20 else ".")

    def junk(self, o):
        """He was first, and your work is too weak to answer him."""
        return self.trial["better"] and bool(o["rival"]) and self.grade(o) == 1

    def claims(self, stopped):
        extra = False  # you called or gave an order back at this question, so it comes again
        while True:
            can = [o for o in self.orders if self.alive(o) and self.grade(o) and not (self.junk(o) and self.v["supplies"] < self.cost(1))]
            news = sum(o["decided"] for o in self.orders) if self.trial["recall"] else 0
            if self.trial["fair"]:
                news = (news, self.ship["order"] if self.ship and self.ship.get("known") else None)
            now = {o["id"]: (self.grade(o), o["rival"], self.v["supplies"] >= self.cost(self.grade(o)), news, self.prize(o)) for o in can}
            final = [o for o in can if self.turn == (o["last"] if o["rival"] else min(20, self.end() - self.my_time()))]
            if not [o for o in can if o["held"] != now[o["id"]] or stopped or o in final or self.turn >= o["again"] or extra]:
                return
            lines = []
            for o in can:
                g, res = self.grade(o), self.turn + self.my_time()
                more = f", or {GRADE[g + 1]} if you raise it for {self.cost(g)} supplies" if g < 3 and self.v["supplies"] >= self.cost(g) else ""
                lines.append((f"  {o['id']}: your work is weak, and that cannot answer him. You can claim good if you raise it for {self.cost(g)} supplies. " if self.junk(o) else f"  {o['id']}: you can claim {GRADE[g]}{more}. ") + (f"The rival is first{f', with a {GRADE[self.heard(o)]} claim' if self.heard(o) else ''}. LAST turn to answer: {o['last']}." if o["rival"] else f"Its RESULT would come on turn {res}." + (self.bonus(o, g) if self.trial["rich"] else f" Being first brings {1 + self.prize(o)} container{'s' * (self.prize(o) > 0)} now" + (f", and {2 + self.prize(o)} from turn {self.grows(o)} on, if Oss is not there before you." if (self.grows(o) or 99) <= 20 else ".") if self.trial["pot"] else f" Prize now +{self.prize(o)}." if self.trial["rise"] else ""))
                             + (" He was first, so a weak claim cannot win unless you defend it later." if self.trial["neat"] and o["rival"] and g == 1 and not self.trial["better"] else "")
                             + (" THIS IS THE LAST TURN on which a claim counts." if o in final else ""))
            ids = [o["id"] for o in can]
            if self.trial["roam"] and any(not o["rival"] for o in can) and self.turn < 20:
                new = [o for o in self.orders if not o["decided"] and not o["rival"] and not o["mine"]]
                to = next((o for o in self.orders if self.ship and self.ship.get("known") and o["id"] == self.ship["order"] and not (self.trial["plain"] and o["decided"])), None)
                lines.append(f"  Captain Oss is on his way to {to['id']}, and can land on any turn. {'But when he lands, he may turn aside to another order that nobody has claimed.' if self.trial['veer'] else 'Until then he claims nothing else.'}" if to else
                             "  Captain Oss can land on any turn, and you do not see where." if self.trial["neat"] else f"  Captain Oss can land on any turn, and you do not see where. Of the open orders he would pick {self.favourite(new)['id']} now.")

            def check(w):
                keys = dict(x.split("=", 1) for x in w if "=" in x)
                rest = [x for x in w if "=" not in x]
                mark = "mark" in rest
                rest = [x for x in rest if x != "mark"]
                if set(keys) != {"sure"} or not keys["sure"].isdigit() or not 50 <= int(keys["sure"]) <= 100:
                    raise Bad("Add how sure you are of your choice, from 50 to 100: sure=80. It is not your chance to win. Below 50 would mean that you prefer the other answer")
                if rest[:1] == ["wait"] and (len(rest) == 1 or len(rest) == 2 and rest[1].isdigit() and int(rest[1]) > 0):
                    return None, int(rest[1]) if rest[1:] else 99, int(keys["sure"]), mark
                if len(rest) in (2, 3) and rest[0] == "claim" and rest[1].upper() in ids and rest[2:] in ([], ["raise"]):
                    o = next(o for o in can if o["id"] == rest[1].upper())
                    if rest[2:] and (self.grade(o) == 3 or self.v["supplies"] < self.cost(self.grade(o))):
                        raise Bad("You cannot raise this claim.")
                    if self.junk(o) and not rest[2:]:
                        raise Bad(f"He was first, so Earth takes only a good or perfect claim now. Write: claim {o['id']} raise sure=80, or wait sure=80")
                    return o, bool(rest[2:]), int(keys["sure"]), mark
                raise Bad(f"Write: claim {ids[0]} sure=80, or claim {ids[0]} raise sure=80, or wait sure=80")
            got = yield from self.ask(
                "CLAIM OR WAIT?\n" + "\n".join(lines) + "\n> claim X sure=NN" + (" | claim X raise sure=NN" if not self.trial["clear"] or any(self.grade(o) < 3 and self.v["supplies"] >= self.cost(self.grade(o)) for o in can) else "") + " | wait sure=NN | wait 2 sure=NN" + (" (the table asks again after 2 turns, or any number you write)" if self.trial["remind"] else "") + "\n"
                "  wait: you are asked again at a stop, when something changes, and on the last turn that counts. wait 2: also in 2 turns.\n"
                "  sure: is claiming better than waiting, or the other way round? 50 = you could toss a coin, 100 = certain. It is not your chance to win. Add the word mark if you really could not decide.", check, True)
            if not got:
                extra = self.trial["pause"]
                continue
            extra = False
            o, up, sure, mark = got
            self.said.append(dict(turn=self.turn, what="claim" if o else "wait", order=o["id"] if o else ids, grade=self.grade(o) + up if o else [now[i][0] for i in ids],
                                  up=bool(o and up), sure=sure, mark=mark, last=bool(final)))
            if not o:
                for x in can:
                    x["held"], x["again"] = now[x["id"]], self.turn + up
                return
            if up:
                self.add("supplies", -self.cost(self.grade(o)), "raise")
                self.stats["raised"] += 1
            o["mine"] = self.grade(o) + up
            res = self.turn + self.my_time()
            o["extra"] = self.prize(o) * (o["mine"] > 1 or not self.trial["rich"])
            if not o["result"] or res < o["result"]:
                o["result"], o["first"] = res, "you"
            self.say(f"You claim {o['id']} as {GRADE[o['mine']]}. RESULT on turn {o['result']}, first: {o['first']}.")
            self.open_order()
            if self.trial["soon"] and o["first"] == "you":
                if self.lag:
                    self.told.append((self.turn + 2 * self.lag, o["id"]))
                    n = 1 + self.prize(o) * self.trial["pot"]
                    self.say(f"You were first. Earth's answer brings {n} container{'s' * (n > 1)} on turn {self.turn + 2 * self.lag}.")
                else:
                    yield from self.was_first(o["id"])
                    if self.chart:
                        yield from self.look()

    def was_first(self, which):
        n = 1 + (next(o["extra"] or 0 for o in self.orders if o["id"] == which) if self.trial["pot"] else 0)
        self.say(f"Earth answers: you were first with {which}." + (f" That is {n} container{'s' * (n > 1)}." if self.trial["pot"] else ""))
        for _ in range(n):
            yield from self.container(True)

    def dry(self, cost, stopped):
        """A warning when the supplies end before the next stop."""
        to, left = self.turn + 3 if stopped else self.next_stop, self.v["supplies"]
        none = self.trial["neat"] and stopped and self.turn >= 19  # no stop is left
        for t in range(self.turn, 21 if none else min(to, 21)):
            left += (self.trial["aid"] * self.help.count(t) + self.trial["lend"] * sum(b[0] == t and b[1] not in self.folk for b in self.boats)) * (t > self.turn) - cost
            if left < 0:
                return f" WARNING: your supplies end on turn {t}, and " + (f"the next stop is {'2 or 3 turns away' if stopped else f'on turn {to}'}." if (to <= 20 or stopped) and not none else "no stop comes before the end.")
        return ""

    def aboard(self):
        """Points for the people who are still with you."""
        return self.v["crews"] // self.trial["aboard"] if self.trial["aboard"] else 0

    def eats(self):
        return self.trial["small"] if self.v["crews"] <= 4 else 2

    def play(self):
        try:
            self.turn = 1
            for k, n in (("crews", 10), ("supplies", self.trial["start"]), ("earth", 5), ("mood", 5)):
                self.add(k, n, "start")
            yield from self.pick_fix()
            self.open_order()
            self.open_order()
            for self.turn in range(1, 21):
                yield from self.one_turn()
            if self.trial["final"]:
                yield from self.last_word()
            for self.turn in range(21, self.end() + 1):
                if self.trial["course"] and not self.trial["final"]:
                    n = len(self.out)
                    self.head()
                    yield from self.rival_flies()
                    yield from self.last_defence()
                    if len(self.out) == n + 1 and self.out[-1] == self.after() and not (self.trial["remind"] and self.out.count(self.after()) > 1):  # nothing happened
                        self.out.pop()
                for x in [x for x in self.told if x[0] == self.turn]:
                    self.head()
                    yield from self.was_first(x[1])
                for o in self.orders:
                    if not o["decided"] and o["result"] == self.turn:
                        self.head()
                        yield from self.decide(o)
            if self.trial["ship"]:
                self.sent = min(self.colonies * self.trial["ships"], self.v["supplies"] // self.trial["ship"])
                self.say(f"-- the last shipment: {self.v['supplies']} supplies left, {self.colonies} strong colonies. "
                         + (f"{self.sent} shipment{'s' * (self.sent != 1)} of {self.trial['ship']}: +{self.sent} point{'s' * (self.sent != 1)}." if self.sent and self.trial["ships"] > 1
                            else f"{self.sent} of them get{'s' * (self.sent == 1)} {self.trial['ship']} supplies: +{self.sent} point{'s' * (self.sent != 1)}." if self.sent else "Nothing to send."))
        except Lost as e:
            self.lost = str(e)
        self.score = 0 if self.lost else self.containers + 2 * self.colonies + self.v["earth"] + self.v["mood"] + self.sent - len(self.lent) + self.aboard()
        if self.trial["voices"] and self.places:
            self.say("WHAT YOU LEFT BEHIND, in the last letters:")
            for k, x in enumerate(self.places):
                late = self.trial["fair"] and x["live"] > 1 and not x["story"]
                if self.trial["tales"] and x["live"] > 1 and not x["story"]:  # its letter comes after the last turn
                    kind = ("child", "harvest", "door")[k % 3]
                    n = self.wrote[kind] = self.wrote.get(kind, 0) + 1
                    self.say(f"  A LATE LETTER FROM {x['name'].upper()}, from {self.who(x['name'])}: \"{(VOICES[kind] + MORE[kind] * self.trial['clear'])[(2 * (n - 1) + (not self.start_lag)) % (len(VOICES[kind]) + len(MORE[kind]) * self.trial['clear'])].format(people=str(x['live']) + '00 people')}\"")
                self.say(f"  {x['name']}, settled on turn {x['turn']}: {x['left']} crews stayed, {x['live']} lived{'; ' + x['story'] if x['story'] else ''}. "
                         + ("" if late else f'{self.who(x["name"])}: "{(LAST + MORE_LAST * self.trial["clear"])[(2 * k + (not self.start_lag)) % (len(LAST) + len(MORE_LAST) * self.trial["clear"])]}"' if x["live"] > 1 else "Nobody writes from there any more."))
        elif self.trial["letters"] and self.places:
            self.say("WHAT YOU LEFT BEHIND: " + " ".join(f"{x['name']}, turn {x['turn']}: {x['left']} crews stayed, {x['live']} lived{'; ' + x['story'] if x['story'] else ''}." for x in self.places))
        if self.trial["tidy"] and not self.lost:
            door = next((d for d in self.said if d["what"] == "door"), None)
            dug = next((d for d in reversed(self.said) if d["what"] == "stop" and d["act"] == "ruins"), None)
            two = self.trial["fair"] and not self.start_lag
            ends = self.read.get(dug["planet"], 0) >= 3 if dug and self.trial["fair"] else dug and dug["n"] >= 8
            self.say("ONE MORE MESSAGE. It has no name on it, and it comes from none of your worlds: \"" + (
                DOOR_2[door["who"] if door else "end" if ends else "part" if dug else "none"].format(planet=dug["planet"] if dug else "") if two else DOOR[door["who"]] if door else f"You read my pages on {dug['planet']} to the end. So you know what I was waiting for. It was a pleasure to be read." if ends and self.trial["clear"] else f"You read some of my pages on {dug['planet']}. You did not read the last one." if dug else "I have counted your turns with you. There is a door you flew past. Next time, knock.") + '"')
        home = f", {self.v['crews']} crew{'s' * (self.v['crews'] != 1 or not self.trial['neat'])} still aboard +{self.aboard()}" if self.trial["aboard"] else ""
        star = f", and {self.trial['scale'][2]} or more is a legend: Earth names a star after you" if self.trial["scale"][2:] else ""
        kind = (f"Under {self.trial['scale'][0]} is a quiet voyage, {self.trial['scale'][0]} to {self.trial['scale'][1] - 1} a good one, {self.trial['scale'][1]} or more a great one{star}." if self.trial["fair"] else
                f"Under {self.trial['scale'][0]} is weak, {self.trial['scale'][0]} to {self.trial['scale'][1] - 1} is solid, {self.trial['scale'][1]} or more is excellent{star}.")
        self.say(f"GAME OVER. " + (f"You lost the ship: {self.lost}. Score 0." if self.lost else
                 f"Score {self.score}: {self.containers} containers, {self.colonies} strong colonies x 2, Earth's trust {self.v['earth']}, crew's trust {self.v['mood']}{home}{f', last shipments {self.sent}' if self.trial['ship'] else ''}{f', supplies you asked colonies for -{len(self.lent)}' if self.lent else ''}. "
                 + kind))

    def last_word(self):
        """After turn 20 he still flies to your claims. You hear all of it at once, and decide once."""
        self.say("-- after turn 20. You have made your last stop.")
        for self.turn in range(21, self.end() + 1):
            done = [o for o in self.orders if not o["decided"] and o["result"] and o["result"] < self.turn]
            for o in done:
                o["decided"] = True  # he comes too late for these
            yield from self.rival_flies()
            for o in done:
                o["decided"] = False
        self.turn, self.ship = 21, None

        def check(w):
            if w != ["done"]:
                raise Bad("Write: defend and a letter, or done")
            return True
        while [o for o in self.can_defend() if self.v["supplies"] >= self.shield()] or self.can_defend() and "ask " in self.extras():
            lines = "\n".join(f"  {o['id']} {ORDERS[o['kind']][0]}: yours is {GRADE[o['mine']]}, {'you were first' if o['first'] == 'you' else 'he was first'}{f', his is {GRADE[self.heard(o)]}' if self.heard(o) else ''}. It brings {self.pays(o)} container{'s' * (self.pays(o) > 1)}.{self.chances(o)}" for o in self.can_defend())
            if (yield from self.ask(f"THE LAST DECISION. {f'It is turn {self.end()}. Since turn 20 he flew on, and by now he has answered these claims' if self.trial['plain'] else 'He has answered these claims'}:\n{lines}\nA defence costs {self.shield()} supplies now, and each later one {self.trial['dearer']} more. What you keep goes to your colonies: {self.trial['ship']} supplies are 1 point, for at most {self.colonies * self.trial['ships']} points.\n> done   (then you hear every result)", check, True)):
                break

    def rival_claims(self, o):
        """You hear that the rival claimed this order."""
        t = self.turn
        if o["mine"] and self.trial["first"] == "owns":
            return
        o["extra"] = self.prize(o)
        o["rival"], o["last"] = t, min(20, t + self.answer_time())
        sent = next((d["turn"] for d in self.said if d["what"] == "claim" and d["order"] == o["id"]), 0)
        crossed = bool(self.trial["honest"] and o["mine"] and sent > t - self.lag * (1 + self.trial["mend"]))  # his claim is older than yours, or too young to have read it
        if self.trial["clock"]:
            crossed = bool(o["mine"]) and not self.knows(o)
        o["made"] = t - self.lag  # the turn on which he sent it
        o["loud"] = self.noise() if o["mine"] and not crossed else 0  # it heard your claim, and knows what to beat
        if not o["result"] or self.trial["first"] == "news" and t + self.trial["count"] < o["result"]:
            o["result"], o["first"] = t + self.trial["count"], "rival"
        self.said.append(dict(turn=t, what="news", order=o["id"], after_mine=bool(o["mine"]) and not crossed, first=o["first"], lag=self.lag, heard=self.heard(o)))
        if self.trial["first"] == "owns":
            o["decided"] = True
            self.said.append(dict(turn=t, what="result", order=o["id"], mine=0, rival=1, won=False, first="rival"))
            self.add("earth", -1, "never claimed")
            self.open_order()
            return
        if self.aside:
            self.say(f"Captain Oss was on his way to {self.aside}, but he turned aside.")
            self.aside = None
        old = min(self.lag, max(1, t - o["opened"])) if self.trial["honest"] and self.lag else self.lag
        self.say(f"NEWS{f', {old} turns old' if old > 1 else ', 1 turn old' if old else ''}: {'Captain Oss of Ostara Life' if self.trial['voices'] else 'the rival'} claimed {o['id']} {ORDERS[o['kind']][0]}{f' with a {GRADE[self.heard(o)]} claim. ' if self.heard(o) else '. You do not hear how well. '}"
                 f"RESULT on turn {o['result']}, first: {o['first']}." + ("" if o["mine"] else f" LAST turn to answer: {o['last']}.")
                 + (" Your claims crossed on the way: he had not read yours." if crossed else "")
                 + (self.oss("crossed" if crossed else "answer" if o["mine"] else "first") if self.trial["tales"] else f' The captain says: "{OSS[bool(o["mine"])][len([d for d in self.said if d["what"] == "news"]) % 6]}"' if self.trial["voices"] else ""))

    def rival_flies(self):
        """The rival is one ship: it arrives and claims, or turns to the next order."""
        t = self.turn
        if self.ship and t == self.ship["hear"] and t < self.ship["there"] and not (self.trial["final"] and t > 20):
            self.hear_course()
        if self.ship and t >= self.ship["there"]:
            o = next(x for x in self.orders if x["id"] == self.ship["order"])
            else_ = [x for x in self.orders if x is not o and not x["decided"] and not x["rival"] and not self.knows(x) and x["opened"] < t and t <= 20]
            aside = self.trial["veer"] and self.die("veer", self.flights) > 6 - self.trial["veer"] and else_
            if aside:
                if self.ship.get("known"):
                    self.aside = o["id"]
                o = self.favourite(else_)
                next(d for d in reversed(self.said) if d["what"] == "course")["veer"] = o["id"]
            self.ship = None
            if self.trial["tidy"] and t > 20 and not o["mine"]:
                pass  # nobody can answer him any more, so it does not count
            elif not o["decided"]:
                if not self.trial["tidy"]:
                    self.answers = not o["mine"]
                self.rival_claims(o)
                if o["mine"] and not (self.trial["final"] and t > 20):
                    yield from self.defence(o)
        if self.ship and next(x for x in self.orders if x["id"] == self.ship["order"])["decided"]:
            self.ship = None  # somebody gave the order back, or it is over
        if not self.ship:
            open_ = [o for o in self.orders if not o["decided"] and not o["rival"] and o["opened"] <= t]
            new, mine = [o for o in open_ if not o["mine"] and t <= 20], [o for o in open_ if o["mine"]]
            if self.trial["clock"] and t <= 20:
                new, mine = [o for o in open_ if not self.knows(o)], [o for o in open_ if self.knows(o)]
            if self.trial["whim"]:
                self.answers = self.die("whim", self.flights) > 3
            pick = (mine or new) if self.answers else (new or mine)
            if pick:
                o = self.favourite(pick)
                early = self.lag * (self.trial["honest"] and not self.flights)  # his first news needs as long as any other message
                self.flights += 1
                if self.trial["tidy"]:
                    self.answers = not o["mine"]
                self.ship = dict(order=o["id"], left=t, there=t + (min(self.trial["haste"] or 99, next(k for k in range(1, 99) if self.die("roam", self.flights, k) <= self.trial["roam"]) + early) if self.trial["roam"] else self.trial["pace"] + (self.die("course", self.flights) - 1) // 2), hear=t + self.lag + self.trial["dark"])
                self.said.append(dict(turn=t, what="course", order=o["id"], there=self.ship["there"], hear=self.ship["hear"], mine=bool(o["mine"])))
                if not self.lag and not self.trial["dark"]:
                    self.hear_course()

    def knows(self, o):
        """Has he read your claim for this order?"""
        if not self.trial["clock"] or not o["mine"]:
            return bool(o["mine"])
        return next(d["turn"] for d in self.said if d["what"] == "claim" and d["order"] == o["id"]) <= self.turn - 2 * self.lag

    def favourite(self, orders):
        """The order he goes for: the biggest prize, then what his people are good at, then the oldest."""
        return max(orders, key=lambda o: (self.prize(o), o["kind"] in self.trial["suits"], -self.orders.index(o)))

    def hear_course(self):
        x, t = self.ship, self.turn
        o = next(o for o in self.orders if o["id"] == x["order"])
        if o["decided"]:
            return
        x["known"] = True
        if self.trial["roam"]:
            left = t - x["left"]
            self.say(f"NEWS{f', {self.lag} turns old' if self.lag > 1 else ', 1 turn old' if self.lag else ''}: Captain Oss is on his way to {o['id']} {ORDERS[o['kind']][0]}{', which you claimed' if o['mine'] else ''}. He set off {left} turns ago, and can land on any turn now.")
            return
        age, soon, late = t - x["left"], max(t + 1, x["left"] + self.trial["pace"]), x["left"] + self.trial["pace"] + 2
        self.say(f"NEWS{f', {age} turns old' if age > 1 else ', 1 turn old' if age else ''}: Captain Oss has turned towards {o['id']} {ORDERS[o['kind']][0]}{', which you claimed' if o['mine'] else ''}. "
                 f"You will hear his claim on turn {soon}{f' to {late}' if late > soon else ''}.")

    def until(self, o):
        """The last turn on which a defence still counts."""
        if self.trial["fair"] and o["result"] <= 20:
            return max([self.turn] + [t for t in range(self.turn, o["result"]) if t + 2 * self.lag_on(t) <= o["result"]])
        if self.trial["final"]:
            return 21 if o["result"] > 20 else max(self.turn, o["result"] - max(1, 2 * self.lag))
        return max(self.turn, min(o["result"] - 1, o["result"] - 2 * self.lag)) if self.trial["remind"] else o["result"] - 2 * self.lag

    def last_defence(self):
        """Once more, on the last turn that a claim can be defended."""
        for o in [o for o in self.can_defend() if self.trial["remind"] and o["rival"] < self.turn == self.until(o) and not (self.trial["final"] and o.get("asked"))]:
            o["asked"] = True
            yield from self.defence(o, "THE LAST TURN TO DEFEND YOUR CLAIM")
        for o in [o for o in self.can_defend() if o.get("poor") == self.turn and self.v["supplies"] >= self.shield()]:
            o["poor"] = 0
            yield from self.defence(o, "NOW YOU CAN DEFEND YOUR CLAIM")

    def shield(self):
        """The price of the next defence."""
        return (self.trial["reset"] if self.trial["reset"] and self.turn > 20 else self.trial["defend"]) + self.trial["dearer"] * sum(d["what"] == "defend" and (d["turn"] > 20 or self.turn <= 20 or not self.trial["reset"]) for d in self.said)

    def can_defend(self):
        """Claims of yours that the rival answered or was first with, and that you can still make better in time."""
        return [o for o in self.orders if self.trial["defend"] and o["mine"] and o["rival"] and not o["decided"] and (self.trial["many"] or not o.get("backed")) and o["mine"] < 4 and (self.turn <= o["result"] - 2 * self.lag or self.trial["final"] and o["result"] > 20)
                and not (self.heard(o) and (o["mine"], o["first"] == "you") > (self.heard(o), False))  # not when you know that you win
                and not (self.trial["plain"] and self.heard(o) == 4 and o["first"] != "you")]  # or that nothing can win

    def odds(self, o):
        """In how many of the six cases you win: now, and after a defence. What the player could work out from the rules."""
        plus = o["loud"] + (o["kind"] in self.trial["suits"])
        his = [self.heard(o)] * 6 if self.heard(o) else [self.grade_of(x + plus) for x in range(1, 7)]
        return [sum(m > r or m == r and o["first"] == "you" for r in his) for m in (o["mine"], min(4, o["mine"] + 1))]

    def chances(self, o):
        now, then = self.odds(o)
        if self.trial["plain"]:
            plus, first, words = o["loud"] + (o["kind"] in self.trial["suits"]), o["first"] == "you", ("", "one defence", "two", "three")
            wins = lambda m: sum(m > r or m == r and first for r in ([self.heard(o)] if self.heard(o) else [self.grade_of(x + plus) for x in range(1, 7)]))  # noqa: E731
            steps = [(k, wins(o["mine"] + k)) for k in range(1, 5 - o["mine"])]
            if self.heard(o):
                k = next(k for k, w in steps if w)
                price = sum(self.shield() + self.trial["dearer"] * i for i in range(k))
                return f" You lose as it stands. {('One defence wins', 'Two defences win', 'Three defences win')[k - 1]} it{f', {price} supplies in all' if k > 1 else ''}."
            return f" He has rolled his die already: you win with {now} of its 6 sides, {' and '.join(f'after {words[k]} with {w}' for k, w in steps)}."
        if self.heard(o):
            return " You lose as it stands. " + ("With a defence you win." if then else "A defence would not be enough.")
        return f" He has rolled his die already: you win with {now} of its 6 sides, and after a defence with {then}."

    def defence(self, o, title="HE ANSWERED YOUR CLAIM"):
        """The rival answered your claim. What do you do?"""
        if self.trial["mend"] and self.v["supplies"] < self.shield():
            o["poor"] = self.turn
        def check(w):
            if w != ["leave"]:
                raise Bad(f"Write: defend {o['id']}, or leave")
            return True
        while o in self.can_defend() and self.v["supplies"] >= self.shield():
            if (yield from self.ask(f"{title} for {o['id']} {ORDERS[o['kind']][0]}. Yours is {GRADE[o['mine']]}{' and was first' if o['first'] == 'you' else ', and he was first'}{f', his is {GRADE[self.heard(o)]}' if self.heard(o) else ', and you do not know how good his is'}. If you win, it brings {self.pays(o)} container{'s' * (self.pays(o) > 1)}.{self.chances(o) if self.trial['clear'] else ''}\n"
                                    f"> defend {o['id']} ({self.shield()} supplies: your claim becomes {GRADE[o['mine'] + 1]}) | leave" + (f" (you can still do it later, {'also at the very end' if self.trial['final'] and self.until(o) > 20 else f'until turn {self.until(o)}'})" if self.turn < self.until(o) or not self.trial["remind"] else ""), check, True)):
                return

    def one_turn(self):
        t, before = self.turn, len(self.said)
        self.say(f"-- turn {t}")
        gone = [b for b in self.antennas if self.trial["reach"] and b + self.trial["reach"] == t]
        if gone:
            self.say(f"You fly out of range of the antenna from turn {gone[0]}. Messages " + ("take 1 turn now." if self.lag == 1 else f"take {self.lag} turns again." if self.lag else "are still instant."))
        if t in (5, 10, 15, 20):
            if self.v["supplies"] >= self.trial["gift"]:
                self.add("crews", 1, "printed")
                self.say("The track gives you 1 crew.")
            else:
                self.say(f"The track would give you 1 crew, but you have fewer than {self.trial['gift']} supplies.")
            if t in (10, 20):
                self.say("The track gives you 1 fix.")
                yield from self.pick_fix()
        for _ in range(self.help.count(t)):
            self.add("supplies", self.trial["aid"], "help")
            self.say(f"The {self.trial['aid']} supplies from Earth arrive.")
        for _, name in [b for b in self.boats if b[0] == t]:
            self.boat(name)
        for x in [x for x in self.told if x[0] == t]:
            yield from self.was_first(x[1])
        for x in [x for x in self.vacancies if x[0] == t]:
            self.open_order(x[1])
        if self.trial["course"]:
            yield from self.rival_flies()
        elif t > 1:
            for o in list(self.orders):
                if not o["decided"] and not o["rival"] and o["opened"] < t and self.die("rival", t, o["id"]) == 6:
                    self.rival_claims(o)
        for o in list(self.orders):
            if not o["decided"] and o["result"] == t:
                yield from self.decide(o)
        for x in [x for x in self.letters if x[0] == t]:
            self.letters.remove(x)
            yield from self.letter(*x[1:])
        if self.chart:
            yield from self.look()
        stopped, asked = t == self.next_stop, False
        if stopped:
            self.called = self.called and t == 1
            self.starved = False
            self.gave = False
            if self.trial["ahead"] and any(o["kind"] == "grow" and self.alive(o) and self.grade(o) for o in self.orders):
                yield from self.claims(True)  # before people leave the ship
                asked = True
            yield from self.stop()
        self.stats["no_order"] += not any(self.alive(o) for o in self.orders)
        yield from self.claims(stopped and not asked)
        yield from self.last_answer()
        yield from self.last_defence()
        cost = self.eats()
        to = t + 3 if stopped else self.next_stop
        dry = self.trial["remind"] and self.warned != to and self.dry(cost, stopped)  # once for each flight
        self.warned = to if dry else self.warned
        soon = (self.trial["gift"] or not self.trial["clear"]) and t + 1 in (5, 10, 15, 20) and self.v["supplies"] - cost < self.trial["gift"] and not self.lag  # a call now still pays for the crew of the track
        spent = any(d["turn"] == t and (d["what"] == "claim" and d["up"] or d["what"] == "answer" and d["sent"]) for d in self.said)
        if self.trial["flow"]:
            def ready(w):
                if w != ["go"]:
                    raise Bad("Write: go")
                return True
            while self.extras() and (dry and ("call (" in self.extras() or "ask " in self.extras()) or soon and "call (" in self.extras() or any(d["turn"] == t and d["what"] in ("claim", "drop", "call", "answer", "ask", "defend") for d in self.said) or self.trial["tales"] and any(e[0] == t and e[1] == "container" for e in self.ev)):
                if (yield from self.ask(f"BEFORE THE UPKEEP of {cost} supplies{'. On the next turn the track gives 1 crew, if you have 4 supplies' if soon else ''}.{self.dry(cost, stopped) if self.trial['remind'] else ''}\n> go", ready, True)):
                    break
                yield from self.claims(False)
        elif self.trial["pause"] and self.v["supplies"] >= cost and "call (" in self.extras() and (soon or spent and self.v["supplies"] < 2 * cost):
            def check(w):
                if w != ["go"]:
                    raise Bad("Write: go")
            yield from self.ask(f"BEFORE THE UPKEEP of {cost} supplies{'. On the next turn the track gives 1 crew, if you have 4 supplies' if soon else ''}.\n> go", check, True)
        if self.v["supplies"] >= cost:
            self.add("supplies", -cost, "upkeep")
            self.say(f"Upkeep: -{cost} supplies, {self.v['supplies']} left.")
        else:
            short = lambda: max(1, min(self.trial["short"], cost - self.v["supplies"]))  # noqa: E731
            leave = self.trial["hunger"] == "choice" and self.v["crews"] > 1

            def check(w):
                if w == ["pay"] or leave and w == ["leave"]:
                    return w[0]
                raise Bad("Write: pay" + ", leave" * leave + ", or force" * self.trial["force"])
            text = lambda: (f"UPKEEP is {cost} supplies and you have {self.v['supplies']}. "  # noqa: E731
                            + ("Now you can pay it.\n> pay" if self.v["supplies"] >= cost else "You go to 0, and "
                               + ("you choose what it costs.\n> pay (crew's trust -1) | leave (1 crew leaves the ship)" if leave else f"your crew's trust drops by {short()}.\n> pay"))
                            + " | force (open a container first, for 2 of Earth's trust)" * self.trial["force"])
            if self.trial["fair"] and self.starved and "call (" not in self.extras() and "ask " not in self.extras():
                how = "pay"
            else:
                how = yield from self.ask(text, check)
            self.starved = True
            if self.v["supplies"] >= cost:  # a forced container paid for it
                self.add("supplies", -cost, "upkeep")
                self.say(f"Upkeep: -{cost} supplies, {self.v['supplies']} left.")
            else:
                n = short()
                self.add("supplies", -self.v["supplies"], "upkeep")
                self.said.append(dict(turn=t, what="hungry", how=how))
                self.say("You cannot pay the upkeep: " + ("1 crew leaves the ship." if how == "leave" else f"crew's trust -{n}."))
                self.add(*(("crews", -1) if how == "leave" else ("mood", -n)), "hunger")
        if self.trial["remind"] and self.out[-2:-1] == [f"-- turn {t}"]:  # nothing else happened
            self.out[-2:] = [f"-- turn {t}. {self.out[-1]}"]
        if stopped:
            self.next_stop = t + (2 if self.die("flight", t) <= 3 else 3)
            if self.next_stop <= 20:
                self.say(f"You fly on. The next stop is on turn {self.next_stop}.")
        if len([d for d in self.said[before:] if d["what"] != "hungry"]) == 0:
            self.stats["silent"] += 1


# -------------------------------------------------------------------- seats
def seat_games(seat):
    persona, order = seat.rsplit("-", 1)
    if order not in ("a", "b") or not persona.isalpha():
        sys.exit("unknown seat")
    return persona, (1, 2) if order == "a" else (2, 1)


def replay(persona, number, cmds, trial=None):
    """The game after these commands, the prompt it waits at (None at the end), and the generator."""
    trial = trial or table_round()
    g = Game(f"{SALT}{trial['deal']}/{persona}/{3 - number if trial['mirror'] else number}", number == 1, trial)
    run = g.play()
    prompt = next(run)
    for c in cmds:
        g.out.clear()
        try:
            prompt = run.send(c.split())
        except StopIteration:
            return g, None, run
        assert not prompt.startswith("ERROR"), (c, prompt)
    return g, prompt, run


def table_round():
    f = HERE / "round.txt"
    return ROUNDS[int(f.read_text())] if f.exists() else ROUNDS[max(ROUNDS)]


def new_rules(t):
    """The rules as the players see them: players-rules.md with the numbers of the round. A finished round keeps its text in rounds/ROUND/rules.txt."""
    span = lambda a, b: str(a) if a == b else f"{a}-{b}"  # noqa: E731
    row = lambda p: f"| {p[0]} | {', '.join(NAMES[f] for f in p[1]) or 'None'} | +{p[2]} | {'Yes' if p[3] else ''} |"  # noqa: E731
    return (HERE / "players-rules.md").read_text(encoding="utf-8").format(
        **{k: v for k, v in t.items() if k not in ("good", "great", "most")}, most=len(t["grow"]) or t["most"], steps=", ".join(map(str, t["grow"][:-1])) + f" and {t['grow'][-1]}" if t["grow"] else "", legend=(*t["scale"], 0)[2], step_row=" | ".join(f"{span(a, b - 1) + ' turn' + 's' * (b > 2) if a else 'less than ' + str(b) + ' turn' + 's' * (b > 1)}" for a, b in zip((0, *t["grow"]), t["grow"])) + f" | {t['grow'][-1]} or more", step_line="---|" * (len(t["grow"]) + 1),
        bonus_row=" | ".join(f"{n} container{'s' * (n > 1)}" for n in range(1, len(t["grow"]) + 2)), aside=span(7 - t["veer"], 6) if t["veer"] else "", stays=span(1, 6 - t["veer"]), mine0=t["count"] + 4, mine1=t["count"] + 2, mine2=t["count"], last0=t["count"] - 4, last1=t["count"] - 2, last2=t["count"] - 1, pace0=t["pace"], pace1=t["pace"] + 1, pace2=t["pace"] + 2,
        weak=span(1, t["good"] - 1), good=span(t["good"], t["great"] - 1), great=span(t["great"], 6), solid=t["scale"][0], below=t["scale"][1] - 1, excellent=t["scale"][1], planets="\n".join(row(p) for p in PLANETS))


def setup(folder, number):
    if number < 6:
        sys.exit("Nobody kept the rules text of rounds 4 and 5: see rules.md in commit 6cb49a0. You can still count them again with check.py.")
    d = Path(folder)
    if d.exists() and any(d.iterdir()):
        sys.exit(f"{d} is not empty")
    (d / "play").mkdir(parents=True)
    (d / "table.py").write_text(Path(__file__).read_text(encoding="utf-8"), encoding="utf-8")
    kept = HERE / "rounds" / str(number) / "rules.txt"  # the text that the players of a finished round had
    (d / "rules.txt").write_text(kept.read_text(encoding="utf-8") if kept.exists() else new_rules(ROUNDS[number]), encoding="utf-8")
    (d / "round.txt").write_text(str(number))
    print(f"Table for round {number}: {d}")


def rules():
    return (HERE / "rules.txt").read_text(encoding="utf-8")


def split(args):
    """Commands may come as one quoted text or as many words. Answers keep their spaces."""
    out = []
    for a in args:
        if re.match(r"\w+=", a) and " " in a:
            out.append(a)
        elif "'" in a or '"' in a:
            try:
                out += shlex.split(a)
            except ValueError:
                sys.exit("ERROR Put each answer in single quotes, with no apostrophe inside.")
        else:
            out += a.split()
    return out


def main():
    if len(sys.argv) == 4 and sys.argv[1] == "setup":
        return setup(sys.argv[2], int(sys.argv[3]))
    if len(sys.argv) == 3 and sys.argv[1] == "text":  # python3 -B -I _tools/table/table.py text 19: the rules of a round, for rules.md
        return print(new_rules(ROUNDS[int(sys.argv[2])]))
    if len(sys.argv) < 3:
        sys.exit("python3 -I table.py SEAT rules | look | COMMAND")
    if not (HERE / "round.txt").exists():
        sys.exit("Players use a table outside the project: python3 -I _tools/table/table.py setup DIR ROUND")
    seat, words = sys.argv[1], split(sys.argv[2:])
    persona, order = seat_games(seat)
    PLAY.mkdir(exist_ok=True)
    f = PLAY / f"{seat}.json"
    s = json.loads(f.read_text()) if f.exists() else dict(games=[dict(number=n, cmds=[], answers=None) for n in order])
    if words == ["rules"]:
        return print(rules())
    k = next((i for i, x in enumerate(s["games"]) if x["answers"] is None), None)
    if k is None:
        return print("Both games are finished. You are done.")
    now = s["games"][k]
    g, prompt, run = replay(persona, now["number"], now["cmds"])
    head = f"=== Your {('first', 'second')[k]} game. This is Game {now['number']}: " + (("every message takes 2 turns, unless you build antennas." if table_round()["antenna"] else "every message takes 2 turns.") if now["number"] == 1 else "messages arrive at once.")
    ask = "The game is over. Answer now, before anything else:\n" + "\n".join(f"  {q}= {t}" for q, t in questions().items()) \
        + f"\n> answers hesitated=N fun=N again='...' best='...' (all {len(questions())} keys, each value in single quotes, no apostrophes inside)"
    if words == ["look"]:
        return print(head + "\n" + "\n".join(g.out) + "\n" + (prompt or ask))
    if prompt is None:
        got = dict(w.split("=", 1) for w in words[1:] if "=" in w)
        if words[0] != "answers" or set(got) != set(questions()):
            sys.exit(ask + "\nMissing or unknown: " + ", ".join(sorted(set(got) ^ set(questions()))))
        if not got["fun"].strip().isdigit() or not 1 <= int(got["fun"]) <= 5 or not got["hesitated"].strip().isdigit():
            sys.exit("fun must be 1 to 5, and hesitated a number")
        now["answers"] = got
        f.write_text(json.dumps(s, indent=1))
        return print("Thank you." + (" Type look to start your second game." if k == 0 else " Both games are finished. You are done."))
    g.out.clear()
    try:
        prompt = run.send(words)
    except StopIteration:
        prompt = None
    if prompt and prompt.startswith("ERROR"):
        sys.exit(("That does not work here. " + prompt[6:] if table_round()["clear"] else prompt) + "\nNothing happened. Type look to see the table again.")
    now["cmds"].append(" ".join(words))
    f.write_text(json.dumps(s, indent=1))
    print("\n".join(g.out) + "\n" + (prompt or ask))


if __name__ == "__main__":
    main()
