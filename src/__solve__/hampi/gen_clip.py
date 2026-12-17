import sys
rows = open('src/__solve__/hampi/rows.txt', encoding='utf-8').read().split('\n', 1)[1].rstrip()
tpl = open('src/__solve__/hampi/clip.tpl.txt', encoding='utf-8').read()
out = tpl.replace('ROWS_HERE', rows, 1)
open('src/components/games/shared/instruction-scene/clips/boulders-hampi-l1.ts', 'w', encoding='utf-8', newline='\n').write(out)
print('ok', len(out))
