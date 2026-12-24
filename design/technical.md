---
type: system
title: Technical plan
description: "To write in stage 2: engine, structure of the code, saving, and where the code lives"
status: stub
chapter: all
stage: 2
---

# Technical plan - to write before the first line of code

## Known so far

- **Platform:** desktop, Steam, for Windows, macOS and Linux.
- **Tech (suggested, not decided):** TypeScript with Phaser, the engine HEXSTORM uses on all three systems.
- **Keep the game rules separate from the graphics.**
- The campaign can be saved at any moment.
- The order of a turn, as the player sees it, is in [mechanics](mechanics.md).

## Questions to answer

1. Phaser, yes or no? What would make us change our mind later?
2. Where does the code live? Suggested: `game/` in this workspace, created when stage 2 starts.
3. What is one turn, step by step, as the code runs it? Which steps can never swap places?
4. How is a message stored, so that its age and arrival are always right?
5. How do rules run without graphics, so that a simulation can play thousands of campaigns?
6. What is in a save file, and what happens to old saves when a rule changes?
7. How are numbers from `design/` loaded, so that a number has one home in the code too?
