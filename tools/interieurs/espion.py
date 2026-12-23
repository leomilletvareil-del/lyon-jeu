"""Lance une scène et note les fichiers qu'elle lit hors du projet : c'est la liste de ce qu'il faut emporter à la ferme.
   python3 tools/interieurs/espion.py planque.py [--montage]   -> tools/interieurs/kit/<scène>.json   (--montage : s'arrête dès que la scène est montée, avant tout calcul de lumière)"""
import sys, os, json, runpy
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.dirname(os.path.dirname(ICI)); s = sys.argv[1]; vus = {}
def note(ev, args):
    if ev == 'open' and isinstance(args[0], str) and args[0].startswith('/home/claude/raw/') and (args[1] is None or 'w' not in str(args[1])): vus[args[0]] = 1
sys.addaudithook(note); sys.path.insert(0, ICI); sys.argv = sys.argv[1:]
def ecrit(): json.dump(sorted(f for f in vus if os.path.isfile(f)), open(f'{ICI}/kit/{os.path.splitext(s)[0]}.json', 'w'), indent=0)
import atexit; atexit.register(ecrit)
if '--montage' in sys.argv:
    sys.argv.remove('--montage'); import cuisson
    def halte(*a, **k): print(s, len(vus), 'fichiers lus'); ecrit(); os._exit(0)
    cuisson.Soupe = halte
runpy.run_path(os.path.join(ICI, s), run_name='__main__')
