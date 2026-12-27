"""Draws img/edu-pattern.svg: the repeating line drawings behind the home page. Classic study things and modern fields, mixed.  Run: python3 tools/make-edu-pattern.py"""
import random, re
src = {
 'book': '<path d="M0 -16C-10 -24 -26 -24 -34 -20V18C-26 14 -10 14 0 22C10 14 26 14 34 18V-20C26 -24 10 -24 0 -16ZM0 -16V22M-26 -11C-20 -13 -13 -12 -8 -9M-26 -1C-20 -3 -13 -2 -8 1M26 -11C20 -13 13 -12 8 -9M26 -1C20 -3 13 -2 8 1"/>',
 'cap': '<path d="M0 -20L38 -4L0 12L-38 -4ZM-22 3V18C-12 27 12 27 22 18V3M38 -4V16"/><circle cx="38" cy="20" r="4"/>',
 'pencil': '<path d="M-7 -34H7V18L0 34L-7 18ZM-7 -24H7M-7 18H7M0 -24V18"/>',
 'bulb': '<path d="M-9 14C-9 6 -20 2 -20 -12A20 20 0 0 1 20 -12C20 2 9 6 9 14ZM-8 21H8M-5 27H5M-6 -8L0 -2L6 -8M0 -2V13"/>',
 'atom': '<ellipse rx="34" ry="12"/><ellipse rx="34" ry="12" transform="rotate(60)"/><ellipse rx="34" ry="12" transform="rotate(120)"/><circle r="4"/>',
 'globe': '<circle r="24"/><ellipse rx="10" ry="24"/><path d="M-24 0H24M-21 -11H21M-21 11H21"/>',
 'ruler': '<path d="M-40 -9H40V9H-40ZM-30 -9V-1M-20 -9V3M-10 -9V-1M0 -9V3M10 -9V-1M20 -9V3M30 -9V-1"/>',
 'compass': '<circle cy="-26" r="5"/><path d="M-2 -21L-18 28M2 -21L18 28M-11 4C-4 9 4 9 11 4"/>',
 'flask': '<path d="M-7 -28H7M-5 -28V-8L-22 22C-24 27 -21 30 -17 30H17C21 30 24 27 22 22L5 -8V-28M-14 10H14"/><circle cx="-4" cy="20" r="3"/><circle cx="7" cy="17" r="2"/>',
 # artificial intelligence: a chip, a small neural network
 'chip': '<rect x="-20" y="-20" width="40" height="40" rx="5"/><path d="M-10 -20V-30M0 -20V-30M10 -20V-30M-10 20V30M0 20V30M10 20V30M-20 -10H-30M-20 0H-30M-20 10H-30M20 -10H30M20 0H30M20 10H30M-10 9L-4 -9L2 9M-8 3H0M9 -9V9"/>',
 'net': '<path d="M-28 -18L0 -28M-28 -18L0 0M-28 -18L0 28M-28 18L0 -28M-28 18L0 0M-28 18L0 28M0 -28L28 0M0 0H28M0 28L28 0"/><g fill="#fff"><circle cx="-28" cy="-18" r="5"/><circle cx="-28" cy="18" r="5"/><circle cy="-28" r="5"/><circle r="5"/><circle cy="28" r="5"/><circle cx="28" r="5"/></g>',
 # robotics
 'robot': '<rect x="-22" y="-16" width="44" height="32" rx="9"/><circle cx="-9" cy="-2" r="4"/><circle cx="9" cy="-2" r="4"/><path d="M-7 8H7M0 -16V-26M-22 -5H-28V6H-22M22 -5H28V6H22M-12 16V22H12V16M-18 34C-18 26 -14 22 -8 22H8C14 22 18 26 18 34"/><circle cy="-29" r="3"/>',
 'arm': '<path d="M-28 30H4M-20 30V22H-4V30M-12 22L-18 -6M-18 -6L14 -22M14 -22L24 -8M18 -6L22 4M24 -8L32 0"/><circle cx="-18" cy="-6" r="5"/><circle cx="14" cy="-22" r="5"/><circle cx="-12" cy="22" r="0.5"/>',
 # drone
 'drone': '<rect x="-12" y="-7" width="24" height="14" rx="6"/><path d="M-12 -4L-30 -12M12 -4L30 -12M-12 4L-30 14M12 4L30 14M-5 7V13H5V7"/><ellipse cx="-31" cy="-14" rx="12" ry="4"/><ellipse cx="31" cy="-14" rx="12" ry="4"/><ellipse cx="-31" cy="16" rx="12" ry="4"/><ellipse cx="31" cy="16" rx="12" ry="4"/>',
 # architecture: towers, a plan of a room
 'towers': '<path d="M-34 30H34M-26 30V-6H-8V30M-8 30V-28L10 -20V30M10 30V2H28V30M-21 2H-13M-21 11H-13M-21 20H-13M-2 -14H4M-2 -4H4M-2 6H4M-2 16H4M16 10H22M16 19H22"/>',
 'plan': '<path d="M-30 -24H30V24H6M-6 24H-30V-24M-2 -24V-6M-2 4H-30M30 2H14M-6 24A12 12 0 0 1 6 12V24M-30 -32H30M-30 -35V-29M30 -35V-29"/>',
 # electrical: a circuit, a plug
 'circuit': '<path d="M-36 0H-22L-18 -9L-10 9L-2 -9L6 9L10 0H18M18 -11V11M25 -11V11M25 0H36M-36 0V24H-6M6 24H36V0"/><circle cy="24" r="6"/>',
 'bolt': '<circle r="26"/><path d="M4 -17L-10 3H0L-4 17L10 -3H0Z"/>',
 # medicine: heart beat, stethoscope, DNA
 'heart': '<path d="M0 28C-34 6 -32 -22 -14 -24C-6 -25 -2 -20 0 -15C2 -20 6 -25 14 -24C32 -22 34 6 0 28ZM-26 2H-10L-5 -9L2 12L7 2H26"/>',
 'steth': '<path d="M-18 -30H-22V-10C-22 4 -2 4 -2 -10V-30H-6M-12 0V14C-12 32 18 32 18 14V6"/><circle cx="18" cy="-1" r="7"/>',
 'dna': '<path d="M-12 -34C-12 -14 12 -14 12 0C12 14 -12 14 -12 34M12 -34C12 -14 -12 -14 -12 0C-12 14 12 14 12 34M-10 -27H10M-8 -20H8M-10 -4H10M-10 5H10M-8 20H8M-10 27H10"/>',
 # communication: satellite, mast, speech
 'sat': '<g transform="rotate(-35)"><rect x="-8" y="-11" width="16" height="22" rx="3"/><path d="M-8 0H-14M8 0H14M-36 -9H-14V9H-36ZM14 -9H36V9H14ZM-25 -9V9M25 -9V9M0 11V17M-8 24A8 8 0 0 1 8 24"/></g>',
 'mast': '<path d="M0 -14L-14 30M0 -14L14 30M-9 14H9M-5 2H5M-9 14L5 2M9 14L-5 2M-10 -26A14 14 0 0 0 -10 -6M10 -26A14 14 0 0 1 10 -6M-18 -32A24 24 0 0 0 -18 0M18 -32A24 24 0 0 1 18 0"/><circle cy="-16" r="4"/>',
 'chat': '<path d="M-30 -22H10A6 6 0 0 1 16 -16V2A6 6 0 0 1 10 8H-14L-24 17V8H-30A6 6 0 0 1 -36 2V-16A6 6 0 0 1 -30 -22ZM-26 -12H6M-26 -3H-6M22 -8H30A6 6 0 0 1 36 -2V14A6 6 0 0 1 30 20H26V28L16 20H2"/>',
 'rocket': '<g transform="rotate(35)"><path d="M0 -34C14 -22 14 2 9 16H-9C-14 2 -14 -22 0 -34ZM-11 0L-21 12V24L-9 16M11 0L21 12V24L9 16M-5 22L0 34L5 22"/><circle cy="-10" r="5"/></g>',
}
words = ['a² + b² = c²', 'E = mc²', 'π', '√x', 'ক খ গ', 'A B C', '01 10', '</>', 'V = IR', '∫ f(x) dx']
N, CELL = 6, 160
order = ['book', 'chip', 'T0', 'drone', 'cap', 'steth', 'robot', 'T1', 'towers', 'pencil', 'net', 'T6', 'heart', 'globe', 'T8', 'circuit', 'bulb', 'sat', 'T4', 'arm', 'atom', 'plan', 'T7', 'dna', 'mast', 'compass', 'T2', 'rocket', 'flask', 'bolt', 'T9', 'chat', 'ruler', 'T3', 'chip', 'T5']
random.seed(4); g = t = ''
for i, n in enumerate(order):
    r, c = divmod(i, N); x = c * CELL + CELL / 2 + random.randint(-20, 20); y = r * CELL + CELL / 2 + random.randint(-20, 20); a = random.randint(-14, 14)
    if n[0] == 'T' and n[1:].isdigit():
        w = words[int(n[1:])].replace('<', '&lt;').replace('>', '&gt;'); t += f'<text transform="translate({x:.0f} {y:.0f}) rotate({a})">{w}</text>'
    else: g += f'<g transform="translate({x:.0f} {y:.0f}) rotate({a}) scale(1.15)">{src[n]}</g>'
S = N * CELL
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}"><g fill="none" stroke="#6A33DB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{g}</g><g fill="#6A33DB" font-family="Georgia,\'Noto Serif Bengali\',\'Kohinoor Bangla\',serif" font-size="28" font-style="italic" text-anchor="middle">{t}</g></svg>'
open('img/edu-pattern.svg', 'w', encoding='utf8').write(svg); print(len(svg), 'bytes')
