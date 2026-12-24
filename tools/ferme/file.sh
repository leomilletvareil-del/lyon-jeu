#!/bin/bash
# État de la ferme : machines occupées et en attente, envoi par envoi.   tools/ferme/file.sh
cd "$(dirname "$0")/../.."; D=$(python3 -c "import json; print(json.load(open('package.json'))['repository']['depot'])"); O=0; A=0
while IFS=$'\t' read -r id nom br date; do [ -n "$id" ] || continue; J=$(gh api "repos/$D/actions/runs/$id/jobs?per_page=100" --jq '[.jobs[].status] | [(map(select(.=="in_progress"))|length),(map(select(.=="queued" or .=="waiting" or .=="pending"))|length),(map(select(.=="completed"))|length)] | @tsv'); read -r o a f <<< "$J"; O=$((O+o)); A=$((A+a)); printf "%-34s %s  en cours %2d  attente %2d  finis %2d\n" "$br" "${date:11:5}Z" "$o" "$a" "$f"
done < <(gh api "repos/$D/actions/runs?per_page=60" --jq '.workflow_runs[] | select(.status!="completed") | [.id,.name,.head_branch,.created_at] | @tsv'); echo "machines occupées : $O ; travaux en attente : $A"
