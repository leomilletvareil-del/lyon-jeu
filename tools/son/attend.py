# Lot qui ne fait qu'attendre une heure (heure de Paris), sur une seule machine : la seconde phase de la commande part ensuite. Sert à laisser la ferme aux autres équipes jusque-là.
import time, datetime
def jusqua(L, C):
    z = datetime.timezone(datetime.timedelta(hours=1)); n = datetime.datetime.now(z); h, m = map(int, L['heure'].split(':')); v = n.replace(hour=h, minute=m, second=0)
    if v < n: v += datetime.timedelta(days=1)
    s = min((v - n).total_seconds(), 60 * L.get('max', 110)); print('attend', round(s / 60), 'min', flush=True); time.sleep(max(0, s))
