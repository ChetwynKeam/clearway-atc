"""Keflavik's destinations on the real boards (avionio.com KEF, December 2026): Copenhagen's table (itself Zurich's and every
airport already in the game) and the four places it lacks."""
import os, importlib.util
_spec = importlib.util.spec_from_file_location('ekch_places', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'ekch', 'places.py'))
_m = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(_m)
AP, _pi = _m.AP, _m.place_icao
AP.update({'KBWI': (39.175, -76.668, 'Baltimore/Washington'), 'KRDU': (35.878, -78.787, 'Raleigh/Durham'), 'KROC': (43.119, -77.672, 'Rochester'),
           'EBLG': (50.637, 5.443, 'Liège'), 'BIKF': (63.985, -22.606, 'Reykjavík Keflavík')})
BOARD = {'Baltimore/Washington': 'KBWI', 'Raleigh/Durham': 'KRDU', 'Rochester': 'KROC', 'Liege': 'EBLG'}
def place_icao(name, al): return BOARD.get(name) or _pi(name, al)
