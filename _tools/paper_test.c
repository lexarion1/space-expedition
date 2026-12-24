/* Play the paper test of builds/01_paper-test/rules.md, to see what a change of its rules would do.

   Build it outside the workspace, then run it:
       cc -O2 -o /tmp/paper_test _tools/paper_test.c -lm
       /tmp/paper_test name=current                          Game 1 with the current rules, about 2 seconds
       /tmp/paper_test name=current game2=1                  Game 2, without the delay
       /tmp/paper_test name="no raise" raise=0 games=1200    try a rule; seed=2 gives other dice
       /tmp/paper_test trace=1 games=1                       read one game, choice by choice
       /tmp/paper_test help                                  every setting

   THE PLAYER. Before each choice it tries every option `tries` times on the same dice, plays each of those games
   to the end by simple habits, and takes the option with the best average score. The habits are tuned to the
   rules at the start of a run. It does not know the next cards or rolls.

   A CLAIM IS CLOSE when claiming, waiting or raising end within half a point of each other on average, and still
   change the score of a single game by 1.5 points or more. It is the nearest a program gets to "I really cannot decide".

   The rules are written out here: a program cannot read them from rules.md. If a rule or a card changes there, change
   PLANETS, CARDS, the settings, or the function named after the step. What it showed, and what it assumes, is in
   builds/01_paper-test/simulated-playtest.md, round 3. */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef unsigned long long U;

static U next_random(U *s) {
    U z = (*s += 0x9e3779b97f4a7c15ULL);
    z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
    z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
    return z ^ (z >> 31);
}

// -------------------------------------------------- the rules: cards
enum { AIR = 1, WATER = 2, SOIL = 4, HEAT = 8, GRAVITY = 16 }; // flaws. The first four can be fixed

static const struct {
    int flaws, supplies, ruins;
} PLANETS[15] = {
    {0, 1, 0},                            // Linna
    {SOIL, 2, 0},                         // Orrin
    {WATER, 2, 1},                        // Tessaly
    {GRAVITY, 3, 0},                      // Marrow
    {HEAT, 3, 0},                         // Vireo
    {GRAVITY | HEAT, 3, 0},               // Kestrel
    {WATER | SOIL, 4, 0},                 // Dunmere
    {GRAVITY | AIR, 4, 0},                // Brask
    {SOIL | HEAT, 3, 1},                  // Ilmar
    {AIR | WATER, 4, 0},                  // Corvane
    {GRAVITY | AIR | HEAT, 5, 1},         // Skarn
    {AIR | WATER | SOIL, 5, 0},           // Pell
    {WATER | SOIL | HEAT, 5, 1},          // Umber
    {AIR | WATER | SOIL | HEAT, 6, 0},    // Grist
    {GRAVITY | AIR | WATER | HEAT, 6, 1}, // Cinder
};

// Containers. 0: +4 supplies, 1: +3 supplies, 2: +1 crew, 3: +1 fix, 4: star map (here: 4 planets instead of 2 at two stops)
static const int CARDS[7] = {0, 0, 1, 1, 2, 3, 4};

// Orders. 0: found a colony, 1: settle a heavy world, 2: relay line, 3: grow the city, 4: read the ruins

// -------------------------------------------------- the rules: settings, name=value on the command line
static int game2 = 0, raise = 4, first_bonus = 1, pay_weak = 1, pay_good = 2, pay_perfect = 3, open_orders = 2;
static int open_at_claim = 1, last_box = 30, answer_time = 0, rival_roll = 6, show_rival = 0, read_rival = 0;
static int survivors = 0, force_cost = 2, lose_cost = 0, jobs = 0, job_supplies = 2, job_crew = 3, job_fix = 3;
static int games = 200, seed = 1, tries = 150, trace = 0;
static const char *name = "";

static const struct {
    const char *name;
    int *value;
    const char *meaning;
} SETTINGS[] = {
    {"game2", &game2, "1: Game 2, without the delay"},
    {"raise", &raise, "supplies to raise a claim one grade, 0: not allowed"},
    {"first_bonus", &first_bonus, "containers for being first"},
    {"pay_weak", &pay_weak, "containers for winning with a weak claim"},
    {"pay_good", &pay_good, "... with a good claim"},
    {"pay_perfect", &pay_perfect, "... with a perfect claim"},
    {"open_orders", &open_orders, "orders open at the start"},
    {"open_at_claim", &open_at_claim, "1: your claim opens the next order, 0: the decision does"},
    {"last_box", &last_box, "last box of the track where a RESULT still counts"},
    {"answer_time", &answer_time, "turns to answer a rival's claim, 0: as in the rules"},
    {"rival_roll", &rival_roll, "the rival claims on this roll or higher"},
    {"show_rival", &show_rival, "1: the news tells how well the rival claimed"},
    {"read_rival", &read_rival, "1: a rival that waited longer claims better"},
    {"survivors", &survivors, "1: a colony is graded by its survivors, not by its flaws"},
    {"force_cost", &force_cost, "Earth's trust lost when you force a container"},
    {"lose_cost", &lose_cost, "Earth's trust lost when your claim is beaten"},
    {"jobs", &jobs, "1: one job on each turn without a stop, instead of the printed gifts"},
    {"job_supplies", &job_supplies, "supplies from one job"},
    {"job_crew", &job_crew, "jobs for a new crew"},
    {"job_fix", &job_fix, "jobs for a new fix"},
    {"games", &games, "games to play"},
    {"seed", &seed, "other dice"},
    {"tries", &tries, "tries for each option, at most 2000"},
    {"trace", &trace, "1: print every choice"},
};

static int MY_RESULT, RIVAL_LAST; // turns from a claim to your RESULT, and from the rival's news to LAST. Set in main()

static void read_options(int c, char **v) {
    int known = sizeof SETTINGS / sizeof *SETTINGS;
    for (int i = 1; i < c; i++) {
        char *q = strchr(v[i], '=');
        int k = known;
        if (q) {
            *q = 0;
            if (!strcmp(v[i], "name")) {
                name = q + 1;
                continue;
            }
            for (k = 0; k < known && strcmp(v[i], SETTINGS[k].name); k++)
                ;
        }
        if (k == known) { // help, or a setting that does not exist
            printf("%s: not a setting. Write name=value, for example raise=0\n", v[i]);
            for (k = 0; k < known; k++)
                printf("  %-14s %4d   %s\n", SETTINGS[k].name, *SETTINGS[k].value, SETTINGS[k].meaning);
            exit(1);
        }
        *SETTINGS[k].value = atoi(q + 1);
    }
    if (tries < 1 || tries > 2000 || games < 1) {
        printf("tries must be 1 to 2000, and games at least 1\n");
        exit(1);
    }
}

// -------------------------------------------------- one game

// Every card and roll of one game, fixed in advance. Two choices can then be compared on the same luck.
typedef struct {
    unsigned char planet[21][4], card[40], order[5], rival_roll[21][5], flight[21], rival_grade[5];
} Dice;

static void make_dice(Dice *w, U seed) {
    U s = seed;
    unsigned char *p = (unsigned char *)w;
    for (size_t i = 0; i < sizeof *w; i += 8) {
        U x = next_random(&s);
        memcpy(p + i, &x, sizeof *w - i < 8 ? sizeof *w - i : 8);
    }
}

#define DIE(b) ((b) * 6 / 256 + 1)

typedef struct {
    signed char state;         // 0: not yet open, 1: open, 2: decided
    signed char have;          // best grade you have ready, for the orders done at a stop
    signed char relays, mine;  // relays built, and the grade of your claim (0: none)
    signed char first;         // who claimed first: 1 you, 2 the rival
    signed char result, last;  // RESULT and LAST on the track
    signed char opened, rival; // turn it opened, and 1 if the rival claimed
    signed char rival_grade;   // 0: not known yet
    signed char rival_age;     // turns the rival waited
    signed char hold;          // you decided to wait, and nothing has changed since
} Order;

typedef struct {
    signed char turn, crews, supplies, earth, mood; // earth and mood: Earth's trust and the crew's trust
    signed char fixed, next_stop;                   // fixed: flaws that no longer count, as bits
    signed char containers, colonies;               // containers you won, and strong colonies: both score
    signed char cards_opened, orders_opened, map;   // map: stops left with the star map
    signed char crew_work, fix_work, lost, won;
    unsigned short planets_left; // cards still in the pile, as bits
    unsigned char cards_left, orders_left;
    Order order[5];
} Game;

// How the player plays the rest of a game while it compares two options. main() finds the best set.
typedef struct {
    int claim_at, answer_at; // lowest grade it claims with, before and after the rival claimed
    int keep_crews, invest;  // crews that stay aboard, and the highest grade it pays for
} Habits;

static Habits habits = {2, 2, 5, 3};

static int lower(int a, int b) {
    return a < b ? a : b;
}

static int higher(int a, int b) {
    return a > b ? a : b;
}

// One of the set bits of m, chosen by the roll u (0 to 255).
static int pickbit(unsigned m, int u) {
    int n = __builtin_popcount(m);
    int k = u * n / 256;
    while (k--)
        m &= m - 1;
    return __builtin_ctz(m);
}

// Turn over the next order.
static void open_order(Game *s, const Dice *w) {
    if (!s->orders_left)
        return;
    int i = pickbit(s->orders_left, w->order[(int)s->orders_opened++]);
    s->orders_left &= ~(1 << i);
    memset(&s->order[i], 0, sizeof(Order));
    s->order[i].state = 1;
    s->order[i].opened = s->turn;
}

// Open a container. won: it scores a point.
static void open_card(Game *s, const Dice *w, int won) {
    if (!s->cards_left)
        s->cards_left = 127;
    int c = pickbit(s->cards_left, w->card[(int)s->cards_opened % 40]);
    s->cards_opened++;
    s->cards_left &= ~(1 << c);
    if (won)
        s->containers++;
    switch (CARDS[c]) {
    case 0:
        s->supplies = lower(30, s->supplies + 4);
        break;
    case 1:
        s->supplies = lower(30, s->supplies + 3);
        break;
    case 2:
        s->crews = lower(16, s->crews + 1);
        break;
    case 3: {
        int l = ~s->fixed & 15;
        if (l)
            s->fixed |= l & -l;
        else
            s->supplies = lower(30, s->supplies + 3);
        break;
    }
    case 4:
        s->map = 2;
    }
}

static int grade_from_roll(int roll) {
    return roll <= 3 ? 1 : roll <= 5 ? 2 : 3;
}

// Step 3: the RESULT of order i.
static void decide(Game *s, const Dice *w, int i) {
    Order *o = &s->order[i];
    o->state = 2;
    int rg = 0;
    if (o->rival) {
        rg = o->rival_grade;
        if (!rg)
            rg = grade_from_roll(DIE(w->rival_grade[i]) + (read_rival ? (o->rival_age <= 3   ? -1
                                                                         : o->rival_age >= 8 ? 1
                                                                                             : 0)
                                                                      : 0));
    }
    if (!o->mine) {
        s->earth--;
        if (s->turn <= 20)
            open_order(s, w);
        return;
    }
    if (!open_at_claim && s->turn <= 20)
        open_order(s, w);
    int n = 0;
    if (o->mine > rg || (o->mine == rg && o->first == 1)) {
        n = o->mine == 1 ? pay_weak : o->mine == 2 ? pay_good : pay_perfect;
        s->earth = lower(12, s->earth + 1);
        s->won++;
    } else if (lose_cost)
        s->earth -= lose_cost;
    if (o->first == 1)
        n += first_bonus;
    while (n--)
        open_card(s, w, 1);
}

static int grade_grow(int c) {
    return c >= 14 ? 3 : c >= 12 ? 2 : c >= 11 ? 1 : 0;
}

// The grade you could claim order i with now, 0 if none.
static int grade(const Game *s, int i) {
    const Order *o = &s->order[i];
    return i == 3   ? grade_grow(s->crews)
           : i == 2 ? (o->relays >= 4   ? 3
                       : o->relays >= 2 ? 2
                       : o->relays >= 1 ? 1
                                        : 0)
                    : o->have;
}

static int canclaim(const Game *s, int i) {
    const Order *o = &s->order[i];
    if (o->state != 1 || o->mine)
        return 0;
    if (o->rival && s->turn > o->last)
        return 0;
    if (!o->rival && s->turn + MY_RESULT > last_box)
        return 0;
    return grade(s, i) > 0;
}

// Is this the last turn on which a claim still counts?
static int lastchance(const Game *s, int i) {
    const Order *o = &s->order[i];
    return o->rival ? s->turn >= o->last : s->turn + MY_RESULT >= last_box;
}

static int canraise(const Game *s, int i) {
    return raise && grade(s, i) < 3 && s->supplies >= raise;
}

// Step 5. up: pay to raise the claim by one grade.
static void send_claim(Game *s, const Dice *w, int i, int up) {
    Order *o = &s->order[i];
    o->mine = grade(s, i) + up;
    if (up)
        s->supplies -= raise;
    if (!o->result || s->turn + MY_RESULT < o->result) {
        o->result = s->turn + MY_RESULT;
        o->first = 1;
    }
    if (open_at_claim)
        open_order(s, w);
}

static void claim_by_habit(Game *s, const Dice *w, int i) {
    send_claim(s, w, i, canraise(s, i) && s->supplies >= raise + 4);
}

// Steps 1 to 3: the printed gifts, the rival and the results. Returns how many pieces of news came.
static int begin(Game *s, const Dice *w) {
    int t = s->turn; // steps 1-3, returns number of news items
    int news = 0;
    if (!jobs) {
        int c0 = s->crews;
        if ((t == 5 || t == 15 || t == 10 || t == 20) && s->supplies >= 4)
            s->crews = lower(16, s->crews + 1);
        if (t == 10 || t == 20) {
            int l = ~s->fixed & 15;
            if (l)
                s->fixed |= l & -l;
        }
        if (s->crews != c0)
            s->order[3].hold = 0;
    }
    if (t > 1)
        for (int i = 0; i < 5; i++) {
            Order *o = &s->order[i];
            if (o->state == 1 && !o->rival && DIE(w->rival_roll[t][i]) >= rival_roll) {
                o->rival = 1;
                o->rival_age = t - o->opened;
                o->last = lower(20, t + RIVAL_LAST);
                if (!o->result || t + 10 < o->result) {
                    o->result = t + 10;
                    o->first = 2;
                }
                if (show_rival)
                    o->rival_grade = grade_from_roll(DIE(w->rival_grade[i]));
                o->hold = 0;
                news++;
            }
        }
    for (int i = 0; i < 5; i++)
        if (s->order[i].state == 1 && s->order[i].result == t) {
            decide(s, w, i);
            news++;
        }
    return news;
}

// Step 4: turn over the planets of a stop.
static int draw(Game *s, const Dice *w, int *c) {
    int n = s->map ? 4 : 2;
    if (s->map)
        s->map--;
    for (int k = 0; k < n; k++) {
        if (!s->planets_left)
            s->planets_left = 0x7fff;
        c[k] = pickbit(s->planets_left, w->planet[(int)s->turn][k]);
        s->planets_left &= ~(1 << c[k]);
    }
    return n;
}

typedef struct {
    int planet, order_no, amount; // what to do at a stop. order_no -1: only take the supplies. amount: crews or supplies
} Choice;

// The grade of an order if you spend this amount on this planet. *surv: crews that survive.
static int grade_here(const Game *s, int p, int ord, int amt, int *surv) {
    int u = __builtin_popcount(PLANETS[p].flaws & ~s->fixed);
    *surv = amt - u;
    if (ord == 0) {
        if (amt < 3 || *surv < 1)
            return 0;
        if (survivors)
            return *surv >= 4 ? 3 : *surv >= 3 ? 2 : *surv >= 2 ? 1 : 0;
        return u > 2 ? 0 : 3 - u;
    }
    if (ord == 1) {
        if (!(PLANETS[p].flaws & GRAVITY) || *surv < 1)
            return 0;
        return amt >= 6 ? 3 : amt >= 4 ? 2 : amt >= 3 ? 1 : 0;
    }
    if (ord == 4)
        return !PLANETS[p].ruins ? 0 : amt >= 8 ? 3 : amt >= 5 ? 2 : amt >= 2 ? 1 : 0;
    return 0;
}

static void do_choice(Game *s, Choice a) {
    s->supplies = lower(30, s->supplies + PLANETS[a.planet].supplies);
    for (int i = 0; i < 5; i++)
        if (i != 3)
            s->order[i].hold = 0;
    if (a.order_no < 0)
        return;
    Order *o = &s->order[a.order_no];
    int v;
    int g = grade_here(s, a.planet, a.order_no, a.amount, &v);
    if (a.order_no == 2) {
        s->crews--;
        o->relays++;
        return;
    }
    if (a.order_no == 4) {
        s->supplies -= a.amount;
        if (g > o->have)
            o->have = g;
        return;
    }
    s->crews -= a.amount;
    if (g > o->have)
        o->have = g;
    if (v >= 2) {
        s->colonies++;
        s->mood = lower(12, s->mood + 1);
    } else
        s->mood--;
}

// Everything that makes sense at a stop.
static int options(const Game *s, const int *c, int n, Choice *a) {
    int m = 0;
    for (int k = 0; k < n; k++) {
        a[m++] = (Choice){c[k], -1, 0};
        for (int i = 0; i < 5; i++) {
            const Order *o = &s->order[i];
            if (i == 3 || o->state != 1 || o->mine || (o->rival && s->turn > o->last))
                continue;
            if (i == 2) {
                if (o->relays < 4 && s->crews > 1)
                    a[m++] = (Choice){c[k], 2, 1};
                continue;
            }
            if (i == 4) {
                if (PLANETS[c[k]].ruins)
                    for (int q = 2; q <= 8; q += 3)
                        if (s->supplies + PLANETS[c[k]].supplies >= q)
                            a[m++] = (Choice){c[k], 4, q};
                continue;
            }
            for (int q = 3; q <= 8 && q < s->crews; q++) {
                int v, g = grade_here(s, c[k], i, q, &v), v2, h = grade_here(s, c[k], i, q - 1, &v2);
                if (!g)
                    continue;
                if (q > 3 && h == g && v > 2)
                    continue;
                a[m++] = (Choice){c[k], i, q};
            }
        }
    }
    return m;
}

// The habits: a rough value for each choice, in points.
static double habit_value(const Game *s, Choice a) {
    double v = PLANETS[a.planet].supplies * (s->supplies < 8 ? 1.0 : .55);
    if (a.order_no < 0)
        return v;
    int sv, g = grade_here(s, a.planet, a.order_no, a.amount, &sv);
    const Order *o = &s->order[a.order_no];
    static const double gv[4] = {0, 2.5, 5, 7.5};
    int late = s->turn >= 18, fl = late ? 1 : habits.keep_crews;
    double lim_ = habits.invest;
    if (a.order_no == 2) {
        if (s->crews - 1 < fl)
            return -9;
        g = o->relays + 1;
        return v + (g == 1 ? 1.6 : g == 2 ? 2. : habits.invest >= 3 ? 1.3 : -.5);
    }
    int tgt = o->rival ? habits.answer_at : habits.claim_at;
    double gain = gv[lower(g, (int)lim_)] - gv[(int)o->have];
    if (g < tgt)
        gain *= .4;
    if (a.order_no == 4)
        return (s->supplies + PLANETS[a.planet].supplies - a.amount < 2) ? -9 : v + gain - a.amount * .5;
    if (s->crews - a.amount < fl)
        return -9;
    return v + gain - a.amount * .75 + (sv >= 2 ? 3 : -1);
}

static Choice habit_stop(const Game *s, const int *c, int n) {
    Choice a[80];
    int m = options(s, c, n, a), b = 0;
    double bv = -1e9;
    for (int i = 0; i < m; i++) {
        double v = habit_value(s, a[i]);
        if (v > bv)
            bv = v, b = i;
    }
    return a[b];
}

static int habit_claims(const Game *s, int i) {
    int g = grade(s, i);
    if (lastchance(s, i))
        return 1;
    if (s->order[i].hold)
        return 0;
    return g >= (s->order[i].rival ? habits.answer_at : habits.claim_at) || s->turn - s->order[i].opened >= 9;
}

// One job on a turn without a stop: 0 supplies, 1 crew, 2 fix. Only if jobs=1.
static void job(Game *s, int j) {
    if (j == 0)
        s->supplies = lower(30, s->supplies + job_supplies);
    else if (j == 1) {
        if (++s->crew_work >= job_crew) {
            s->crew_work = 0;
            s->crews = lower(16, s->crews + 1);
            if (s->order[3].state == 1)
                s->order[3].hold = 0;
        }
    } else {
        if (++s->fix_work >= job_fix) {
            s->fix_work = 0;
            int l = ~s->fixed & 15;
            if (l)
                s->fixed |= l & -l;
        }
    }
}

static int habit_job(const Game *s) {
    if (s->supplies < 5)
        return 0;
    if (s->fix_work || (s->turn < 8 && !s->crew_work && (~s->fixed & 15) && s->crews > 9))
        return 2;
    return 1;
}

static int upkeep(const Game *s) {
    return s->crews <= 4 ? 3 : 2;
}

// Steps 6 and 7: upkeep and flight.
static void finish(Game *s, const Dice *w, int stopped) {
    int u = upkeep(s);
    if (s->supplies >= u)
        s->supplies -= u;
    else {
        s->supplies = 0;
        s->mood--;
    }
    if (stopped)
        s->next_stop = s->turn + (DIE(w->flight[(int)s->turn]) <= 3 ? 2 : 3);
    if (s->mood <= 0 || s->earth <= 0 || s->crews <= 0)
        s->lost = 1;
    s->turn++;
}

// The results after turn 20, and the score.
static double ending(Game *s, const Dice *w) {
    if (s->lost)
        return 0;
    for (int t = 21; t <= last_box && !s->lost; t++)
        for (int i = 0; i < 5; i++)
            if (s->order[i].state == 1 && s->order[i].result == t) {
                s->turn = t;
                decide(s, w, i);
                if (s->earth <= 0)
                    s->lost = 1;
            }
    return s->lost ? 0 : s->containers + 2 * s->colonies + s->earth + s->mood;
}

static void claims_by_habit(Game *s, const Dice *w, int from) {
    for (int i = from; i < 5; i++)
        if (canclaim(s, i) && habit_claims(s, i))
            claim_by_habit(s, w, i);
}

// Play the rest by habit and return the score. phase 0: new turn, 1: claims from order `from`, 2: job, 3: upkeep.
static double play_on(Game s, const Dice *w, int phase, int from,
                      int stopped) { // phase 1: claims_by_habit from 'from'; 2: job; 3: finish; 0: new turn
    for (;;) {
        if (phase == 0) {
            if (s.turn > 20 || s.lost)
                break;
            begin(&s, w);
            if (s.earth <= 0) {
                s.lost = 1;
                break;
            }
            stopped = s.next_stop == s.turn;
            if (stopped) {
                int c[4];
                int n = draw(&s, w, c);
                do_choice(&s, habit_stop(&s, c, n));
            }
            from = 0;
            phase = 1;
        }
        if (phase == 1) {
            claims_by_habit(&s, w, from);
            phase = 2;
        }
        if (phase == 2) {
            if (jobs && !stopped)
                job(&s, habit_job(&s));
            phase = 3;
        }
        finish(&s, w, stopped);
        phase = 0;
    }
    return ending(&s, w);
}

typedef struct {
    double mean[80];
    int best, second;
    double gap, stake;
} Compared;

static Dice LOOK[2000];

// Try m versions of the game on the same dice and see which ends best.
static void compare(Game *opt, int m, int phase, int *from, int stopped, U seed, Compared *e) {
    static double v[80][2000];
    for (int k = 0; k < tries; k++)
        make_dice(&LOOK[k], seed + k * 7919);
    for (int i = 0; i < m; i++) {
        e->mean[i] = 0;
        for (int k = 0; k < tries; k++) {
            v[i][k] = play_on(opt[i], &LOOK[k], phase, from ? from[i] : 0, stopped);
            e->mean[i] += v[i][k] / tries;
        }
    }
    int b = 0;
    for (int i = 1; i < m; i++)
        if (e->mean[i] > e->mean[b])
            b = i;
    int c = -1;
    for (int i = 0; i < m; i++)
        if (i != b && (c < 0 || e->mean[i] > e->mean[c]))
            c = i;
    e->best = b;
    e->second = c;
    e->gap = c < 0 ? 9 : e->mean[b] - e->mean[c];
    e->stake = 0;
    if (c >= 0)
        for (int k = 0; k < tries; k++)
            e->stake += fabs(v[b][k] - v[c][k]) / tries;
}

static void start(Game *s, const Dice *w) {
    memset(s, 0, sizeof *s);
    s->turn = 1;
    s->crews = 10;
    s->supplies = 8;
    s->earth = s->mood = 5;
    s->next_stop = 1;
    s->planets_left = 0x7fff;
    s->cards_left = 127;
    s->orders_left = 31;
    s->fixed = WATER;
    for (int i = 0; i < open_orders; i++)
        open_order(s, w);
}

#define CLOSE(e) ((e).gap <= .5 && (e).stake >= 1.5)

// -------------------------------------------------- many games
int main(int c, char **v) {
    read_options(c, v);
    MY_RESULT = game2 ? 10 : 14;
    RIVAL_LAST = answer_time ? answer_time : game2 ? 9 : 6;
    // tune the habits to these rules
    {
        double bv = -1;
        Habits bp = habits;
        for (int a = 1; a < 4; a++)
            for (int b = 1; b < 4; b++)
                for (int f = 3; f < 8; f++)
                    for (int in = 2; in < 4; in++) {
                        habits = (Habits){a, b, f, in};
                        double t = 0;
                        for (int g = 0; g < 1500; g++) {
                            Dice w;
                            make_dice(&w, 777 + g * 31);
                            Game s;
                            start(&s, &w);
                            t += play_on(s, &w, 0, 0, 0);
                        }
                        if (t > bv)
                            bv = t, bp = habits;
                    }
        habits = bp;
    }
    double sc = 0;
    int lost = 0, ge2 = 0, seen = 0, chard = 0, quiet = 0, turns = 0, noclaim = 0, jn = 0, jh = 0, jc[3] = {0};
    int forced = 0, wins = 0, dec = 0, cnow = 0, crel = 0;
    for (int g = 0; g < games; g++) {
        Dice w;
        U sd = (U)seed * 1000003ULL + g * 104729ULL;
        make_dice(&w, sd);
        U es = sd ^ 0xabcdefULL;
        Game s;
        start(&s, &w);
        int h = 0;
        while (s.turn <= 20 && !s.lost) {
            int t0 = s.turn;
            int news = begin(&s, &w);
            if (s.earth <= 0) {
                s.lost = 1;
                break;
            }
            int stop = s.next_stop == s.turn, asked = 0;
            Game o[80];
            Compared e;
            if (stop) {
                asked = 1;
                int cd[4], n = draw(&s, &w, cd);
                Choice a[80];
                int m = options(&s, cd, n, a);
                if (m > 1) {
                    int keep = 0;
                    Choice b[80];
                    for (int i = 0; i < m; i++)
                        if (habit_value(&s, a[i]) > -9 || s.turn > 15 || a[i].order_no < 0)
                            b[keep++] = a[i];
                    m = keep;
                    memcpy(a, b, sizeof b);
                    for (int i = 0; i < m; i++) {
                        o[i] = s;
                        do_choice(&o[i], a[i]);
                    }
                    compare(o, m, 1, 0, 1, es += 99991, &e);
                    if (trace)
                        printf("t%d stop: %d options, best planet %d order %d amount %d, gap %.2f stake %.1f\n", s.turn, m,
                               a[e.best].planet, a[e.best].order_no, a[e.best].amount, e.gap, e.stake);
                    s = o[e.best];
                } else
                    do_choice(&s, a[0]);
            }
            int anyc = 0;
            for (int i = 0; i < 5; i++) {
                if (s.order[i].state == 1 && !s.order[i].mine && !(s.order[i].rival && s.turn > s.order[i].last) &&
                    !(!s.order[i].rival && s.turn + MY_RESULT > last_box))
                    anyc = 1;
                if (!canclaim(&s, i))
                    continue;
                if (s.order[i].hold && !lastchance(&s, i))
                    continue;
                asked = 1;
                o[0] = s;
                claim_by_habit(&o[0], &w, i);
                o[1] = s;
                o[1].order[i].hold = 1;
                // the player must not see which order comes next, so each try draws it again
                Game z = s;
                static double q[3][2000];
                double m[3] = {0, 0, -1e9};
                int no = canraise(&s, i) ? 3 : 2;
                if (no == 3)
                    m[2] = 0;
                es += 99991;
                for (int k = 0; k < tries; k++) {
                    make_dice(&LOOK[k], es + k * 7919);
                    Game y = z;
                    send_claim(&y, &LOOK[k], i, 0);
                    q[0][k] = play_on(y, &LOOK[k], 1, i + 1, stop);
                    q[1][k] = play_on(o[1], &LOOK[k], 1, i + 1, stop);
                    if (no == 3) {
                        y = z;
                        send_claim(&y, &LOOK[k], i, 1);
                        q[2][k] = play_on(y, &LOOK[k], 1, i + 1, stop);
                    }
                    for (int j = 0; j < no; j++)
                        m[j] += q[j][k] / tries;
                }
                int b1 = 0;
                for (int j = 1; j < no; j++)
                    if (m[j] > m[b1])
                        b1 = j;
                int b2 = -1;
                for (int j = 0; j < no; j++)
                    if (j != b1 && (b2 < 0 || m[j] > m[b2]))
                        b2 = j;
                double sk = 0;
                for (int k = 0; k < tries; k++)
                    sk += fabs(q[b1][k] - q[b2][k]) / tries;
                seen++;
                cnow += b1 != 1;
                crel += b1 == 2;
                int hd = m[b1] - m[b2] <= .5 && sk >= 1.5;
                if (hd) {
                    chard++;
                    h++;
                }
                if (trace)
                    printf("t%d claim? order %d grade %d rival %d: now %.2f wait %.2f raise %.2f stake %.1f\n", s.turn, i,
                           grade(&s, i), s.order[i].rival, m[0], m[1], no == 3 ? m[2] : -1, sk);
                if (b1 != 1)
                    send_claim(&s, &w, i, b1 == 2);
                else
                    s.order[i].hold = 1;
            }
            if (!anyc)
                noclaim++;
            if (jobs && !stop) {
                for (int j = 0; j < 3; j++) {
                    o[j] = s;
                    job(&o[j], j);
                }
                compare(o, 3, 3, 0, 0, es += 99991, &e);
                jn++;
                jc[e.best]++;
                if (CLOSE(e))
                    jh++;
                job(&s, e.best);
            }
            if (s.supplies < upkeep(&s)) {
                if (s.earth > force_cost) {
                    o[0] = s;
                    double a0 = 0, a1 = 0;
                    es += 99991;
                    for (int k = 0; k < tries; k++) {
                        make_dice(&LOOK[k], es + k * 7919);
                        a0 += play_on(s, &LOOK[k], 3, 0, stop);
                        Game y = s;
                        y.earth -= force_cost;
                        open_card(&y, &LOOK[k], 0);
                        a1 += play_on(y, &LOOK[k], 3, 0, stop);
                    }
                    if (a1 > a0) {
                        forced++;
                        s.earth -= force_cost;
                        open_card(&s, &w, 0);
                    }
                }
            }
            turns++;
            int ask = asked || news || (!jobs && (t0 == 5 || t0 == 10 || t0 == 15 || t0 == 20));
            quiet += !ask;
            finish(&s, &w, stop);
        }
        double x = ending(&s, &w);
        sc += x;
        lost += s.lost;
        wins += s.won;
        for (int i = 0; i < 5; i++)
            dec += s.order[i].state == 2;
        ge2 += h >= 2;
        if (trace)
            printf("score %.0f lost %d\n", x, s.lost);
    }
    double n = games;
    printf(
        "%-34s score %4.1f | lost %2.0f%% | claims to think about %.1f | close claims %.2f | games with 2 or more %2.0f%% "
        "(+-%.1f) | claims now %2.0f%% | raises %2.0f%% | turns that ask nothing %2.0f%% | turns with no order to claim "
        "%2.0f%% | orders won %.1f of %.1f | containers forced %.2f",
        name, sc / n, 100 * lost / n, seen / n, chard / n, 100 * ge2 / n, 100 * sqrt(ge2 / n * (1 - ge2 / n) / n),
        100. * cnow / higher(1, seen), 100. * crel / higher(1, seen), 100. * quiet / turns, 100. * noclaim / turns, wins / n,
        dec / n, forced / n);
    if (jobs)
        printf(" | jobs: supplies %.0f%%, crew %.0f%%, fix %.0f%%, close %.0f%%", 100. * jc[0] / higher(1, jn),
               100. * jc[1] / higher(1, jn), 100. * jc[2] / higher(1, jn), 100. * jh / higher(1, jn));
    printf("\n");
    return 0;
}
