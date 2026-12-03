"""Cut ATELIER's two Archivo faces from the google/fonts variable font.

Archivo[wdth,wght].ttf (OFL 1.1) carries width 62-125 and weight 100-900.
React Native cannot select a width axis, so each width ATELIER uses becomes
its own family with the weight axis kept: "Archivo" (width 100) and
"Archivo Expanded" (width 125), subset to Latin, written as TTF (native,
expo-font) and woff2 (web, next/font and Storybook).

Usage, with fontTools and brotli installed:
  python3 -I internal/tooling/cut-archivo.py <path to Archivo[wdth,wght].ttf> packages/assets/fonts
Source and commit: docs/SOURCE_PROVENANCE.md "Fonts".
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

UNICODES = '0000-00FF,0131,0152-0153,02BB-02BC,02C6,02DA,02DC,2000-206F,2074,20AC,2122,2191,2193,2212,2215,00D7,FEFF,FFFD'


def cut(source: Path, out: Path, width: int, family: str, stem: str) -> None:
    font = TTFont(source, lazy=False, recalcTimestamp=False)
    options = subset.Options()
    options.layout_features = ['*']
    options.name_IDs = ['*']
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=subset.parse_unicodes(UNICODES))
    subsetter.subset(font)
    font = instantiateVariableFont(font, {'wdth': width}, updateFontNames=False)
    for record in font['name'].names:
        if record.nameID in (1, 16):
            record.string = family
        elif record.nameID == 4:
            record.string = f'{family} Variable'
        elif record.nameID == 6:
            record.string = f'{stem}-Variable'
        elif record.nameID == 3:
            record.string = f'{stem}-Variable;W1-ATELIER'
    font.flavor = None
    font.save(out / f'{stem}-Variable.ttf')
    font.flavor = 'woff2'
    font.save(out / f'{stem}-Variable.woff2')


if __name__ == '__main__':
    source, out = Path(sys.argv[1]), Path(sys.argv[2])
    cut(source, out, 100, 'Archivo', 'Archivo')
    cut(source, out, 125, 'Archivo Expanded', 'ArchivoExpanded')
