#!/bin/zsh
# make.sh FAMILY MAX_CREDITS NAME...   makes the named pictures of one family (see pictures.py) into raw/FAMILY. It costs credits.
# It needs Blender with the Higgsfield add-on, signed in. A second Blender runs without a window, and an open one is left alone.
H="$(cd "$(dirname "$0")" && pwd)"; F="$1"; C="$2"; shift 2; J="$(mktemp)"; L="$(mktemp)"
python3 "$H/pictures.py" "$@" > "$J" || exit 1
/Applications/Blender.app/Contents/MacOS/Blender --background --python "$H/gen.py" -- "$J" "$H/raw/$F" "$C" > "$L" 2>&1
grep '^@@' "$L" | cut -c3-; grep -E 'Traceback|Error' "$L" | grep -v 'cannot schedule new futures' | head -5
rm -f "$J" "$L"
