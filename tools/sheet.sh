#!/bin/bash
# tools/sheet.sh out.png a.png b.png ... (2 columns, run in the shots folder)
out=$1; shift; n=$#; i=(); for f in "$@"; do i+=(-i "$f"); done; r=$(((n+1)/2))
f=""; for ((k=0;k<n;k++)); do f+="[$k]scale=${CELL:-960:540}:force_original_aspect_ratio=decrease,pad=${CELL:-960:540}[v$k];"; done
l=""; for ((k=0;k<n;k++)); do [ $k -gt 0 ] && l+="|"; l+="$(((k%2)*960))_$(((k/2)*540))"; done
v=""; for ((k=0;k<n;k++)); do v+="[v$k]"; done
ffmpeg -v error -y "${i[@]}" -filter_complex "$f${v}xstack=inputs=$n:layout=$l" -frames:v 1 "$out"
