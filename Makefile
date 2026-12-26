# Every command of this workspace. `make` or `make help` lists them.
# Works with the make that comes with macOS (3.81) and with Linux. Needs Node 24 and Python 3.9, or newer.

PY   = python3 -B -I
NPM  = npm --prefix game
DEPS = game/node_modules/.package-lock.json

BROWSE = $(shell command -v open || command -v xdg-open || echo true)

# Settings you may give on the command line, for example: make play SEED=101 START=full
PORT  = 5173
SEED  =
START = first
OPEN  = yes
ARGS  =
DIR   =
ROUND =
WHAT  =
PARTS =

need = $(if $($(1)),,$(error Say $(1), for example: make $@ $(2)))
page = /$(if $(SEED),?seed=$(SEED)&start=$(START))
site = http://127.0.0.1:$(PORT)
PAPER = $(or $(TMPDIR),/tmp/)every-sun-paper-test

.DEFAULT_GOAL := help
.PHONY: help install play build preview test numbers bots check docs links guide guide-read guide-open \
	economy campaign tables need near-zone building claims record actors-setup actors-count \
	paper paper-rules paper-setup paper-check paper-plans

help: ## Show this list
	@awk 'BEGIN {FS = ":.*## "} /^##@ / {printf "\n%s\n", substr($$0, 5)} /^[a-z-]+:.*## / {printf "  make %-13s %s\n", $$1, $$2}' $(firstword $(MAKEFILE_LIST))
	@echo

##@ The game
$(DEPS): game/package.json game/package-lock.json
	$(NPM) install
	@touch $@

install: $(DEPS) ## Install what the game needs, once. The other commands do it for you

play: $(DEPS) ## Play in the browser. SEED=101 START=full for chosen worlds, PORT=5174, OPEN=no
	@if curl -fs "$(site)/" 2>/dev/null | grep -q "<title>Every Sun We Leave"; then \
		echo "The game is already running: $(site)$(page)"; $(if $(filter yes,$(OPEN)),$(BROWSE) "$(site)$(page)";) \
	else $(NPM) run dev -- --port $(PORT) $(if $(filter yes,$(OPEN)),--open "$(page)"); fi

build: $(DEPS) ## Make a finished version for any web server, in game/dist/
	$(NPM) run build

preview: build ## Make the finished version and look at it in the browser. OPEN=no
	cd game && npx --no-install vite preview $(if $(filter yes,$(OPEN)),--open)

##@ Checks
check: test links ## Everything quick: the tests of the game, the links, and whether the guide is up to date
	$(PY) _tools/guide.py --check

test: $(DEPS) ## Test the rules of the game, 40 recorded runs included
	$(NPM) test

bots: $(DEPS) ## Simulated players try every plan, less than a minute. ARGS="--games 400 --from 50000" or ARGS=--first
	$(NPM) run bots -- $(ARGS)

##@ Documents
docs: ## After a change in the documents: rebuild the indexes and the guide, check the links
	$(PY) _tools/index.py design builds
	$(PY) _tools/links.py
	$(PY) _tools/guide.py

links: ## Check every link and input
	$(PY) _tools/links.py

guide: ## Build the page that shows the whole game
	$(PY) _tools/guide.py

guide-open: guide ## Build that page and open it
	@$(BROWSE) guide/index.html

guide-read: ## Say that parts of the page were read again: PARTS="play status"
	$(call need,PARTS,PARTS="play status")$(PY) _tools/guide.py --reread $(PARTS)

##@ Numbers and simulations
numbers: ## Bring the numbers of the design into the game. "make play" and "make build" do it too
	$(NPM) run numbers

economy: ## Does Chapter 1 hold together? 10 seconds. ARGS='--try "Farm=4"'
	$(PY) _tools/economy.py $(ARGS)

campaign: ## Play whole campaigns, 10 seconds. ARGS="--try cradle_str=60", ARGS=--names lists what you can change
	$(PY) _tools/campaign.py $(ARGS)

tables: ## Compare rules in one table: WHAT="friends orders". Without WHAT it lists the tables
	$(PY) _tools/campaign_tables.py $(WHAT) $(ARGS)

need: ## The rules of stage 2 a second time, written apart from the game: play some runs, seconds
	$(PY) _tools/need.py $(ARGS)

near-zone: ## The race that stage 2 was until 2026-12-26, 1 minute. ARGS="--built --turns 30 --only then"
	$(PY) _tools/near_zone.py $(or $(ARGS),--turns 30 --delay 2)

building: ## How many jobs may the ship do at a time? 10 seconds
	$(PY) _tools/building_limits.py $(ARGS)

claims: ## Is "claim now or wait" a real choice? 15 seconds
	$(PY) _tools/claims.py $(ARGS)

record: ## Record 40 runs again for the tests, after a rule changed. Replaces the old recording
	$(PY) _tools/need.py --record 40 game/test/fixtures/simulated-runs.json

##@ Rounds with AI actors
actors-setup: ## A table for eight actors, outside the project: DIR=/tmp/round2 ROUND=2
	$(call need,DIR,DIR=/tmp/round2 ROUND=2)$(call need,ROUND,DIR=/tmp/round2 ROUND=2)node game/play/table.ts setup "$(abspath $(DIR))" $(ROUND)

actors-count: ## Count the runs of a table again: DIR=/tmp/round2
	$(call need,DIR,DIR=/tmp/round2)node game/play/table.ts count "$(abspath $(DIR))"

##@ The paper test of stage 1
paper: ## Simulate the paper rules, 2 seconds. ARGS='name="no raise" raise=0', ARGS=help
	@cc -O2 -o "$(PAPER)" _tools/paper_test.c -lm
	"$(PAPER)" $(or $(ARGS),name=current)

paper-rules: ## Print the rules a player gets. ROUND=17 for those of an earlier round
	$(PY) _tools/table/table.py text $(or $(ROUND),19)

paper-setup: ## A table for actors, outside the project: DIR=/tmp/paper ROUND=19
	$(call need,DIR,DIR=/tmp/paper ROUND=19)$(call need,ROUND,DIR=/tmp/paper ROUND=19)$(PY) _tools/table/table.py setup "$(abspath $(DIR))" $(ROUND)

paper-check: ## Read a finished round: ROUND=17 WHAT=games (or answers, claims, pulse)
	$(call need,ROUND,ROUND=17 WHAT=games)$(PY) _tools/table/check.py $(ROUND) $(or $(WHAT),games)

paper-plans: ## Does a blind recipe win? WHAT=recipes, or another table named in _tools/table/plans.py
	$(PY) _tools/table/plans.py $(or $(WHAT),recipes)
