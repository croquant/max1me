#!/usr/bin/env python3
"""Build words.js from google-10000: common English nouns + infinitive verbs,
4-6 letters, no plurals, no proper nouns, no junk tokens.

Pipeline: google-10000 (frequency) & ENABLE (valid words, kills acronyms and
noise like smtp/mysql/gras) -> WordNet noun/verb synsets -> inflection
heuristics against ENABLE (plurals, past tense) -> proper-noun lists ->
whitelist of common nouns that are also first names.

Run with: /tmp/wendvenv/bin/python build-words.py  (needs nltk + tagger data)
"""
import json, re, urllib.request, collections, nltk

MIN, MAX = 4, 6
RE = re.compile(r'^[a-z]{%d,%d}$' % (MIN, MAX))
URLS = {
    'base': 'https://raw.githubusercontent.com/first20hours/google-10000-english/master/google-10000-english.txt',
    'enable1': 'https://raw.githubusercontent.com/dolph/dictionary/master/enable1.txt',
    'names': 'https://raw.githubusercontent.com/hadley/data-baby-names/master/baby-names.csv',
}

# Proper nouns and junk to remove outright.
MONTHS = {'march', 'april', 'june', 'july'}
DAYS = {'monday', 'friday', 'sunday'}
COUNTRIES = {'china', 'japan', 'india', 'spain', 'france', 'egypt', 'italy', 'korea',
             'canada', 'brazil', 'mexico', 'poland', 'sweden', 'turkey', 'norway',
             'russia', 'greece'}
DEMONYMS = {'greek', 'swiss', 'dutch', 'irish', 'welsh', 'german', 'french', 'danish',
            'polish', 'arab', 'roman', 'hebrew', 'latin', 'jewish', 'saudi', 'czech', 'asian'}
PLACES = {'asia', 'africa', 'europe', 'china', 'japan', 'india', 'spain', 'france', 'egypt',
          'italy', 'korea', 'canada', 'brazil', 'mexico', 'poland', 'sweden', 'turkey', 'norway',
          'russia', 'greece', 'iran', 'iraq', 'oman', 'yemen', 'syria', 'libya', 'nepal', 'chile',
          'peru', 'ghana', 'kenya', 'niger', 'sudan', 'qatar', 'congo', 'angola', 'zambia',
          'uganda', 'israel', 'kuwait', 'jordan', 'lebanon', 'taiwan', 'samoa', 'tonga', 'fiji',
          'haiti', 'malta', 'crete', 'sicily', 'sahara', 'nile', 'alps', 'andes',
          'london', 'paris', 'rome', 'oslo', 'berlin', 'tokyo', 'osaka', 'cairo', 'delhi',
          'mumbai', 'dubai', 'lagos', 'sydney', 'perth', 'ottawa', 'dublin', 'vienna', 'prague',
          'warsaw', 'madrid', 'lisbon', 'munich', 'milan', 'turin', 'havana', 'quebec', 'geneva',
          'manila', 'moscow', 'york', 'leeds', 'wales', 'miami', 'dallas', 'denver', 'boston',
          'texas', 'ohio', 'iowa', 'utah', 'idaho', 'maine', 'alaska', 'hawaii', 'nevada',
          'oregon', 'kansas', 'cyprus'}
EXTRA_REMOVE = {'amino', 'above', 'first', 'dead', 'below', 'over', 'even', 'still', 'very',
                'thus', 'jones', 'rogers', 'active', 'absent', 'bald', 'eager', 'apache', 'apollo',
                'real', 'nazi', 'burke', 'cisco', 'must', 'crude', 'aerial', 'calm', 'prior', 'elite'}
PROFANITY = {'shit', 'slut', 'fuck', 'damn', 'hell', 'bitch', 'cunt', 'dick', 'cock',
             'piss', 'pussy', 'boob', 'boner', 'nigger', 'nigga', 'faggot', 'fucker'}
IRREGULAR_PLURALS = {'men', 'women', 'feet', 'teeth', 'mice', 'geese', 'oxen', 'people', 'data'}
# Common nouns/verbs that are also common first names; restore them.
WHITELIST = {'art', 'bill', 'carol', 'crystal', 'faith', 'grace', 'guy', 'hope', 'iris',
             'ivy', 'jack', 'jade', 'jay', 'lily', 'mark', 'melody', 'mike', 'nick',
             'olive', 'pearl', 'ray', 'rose', 'ruby', 'sage', 'spring', 'summer',
             'winter', 'autumn', 'dawn', 'amber', 'holly', 'poppy', 'daisy', 'violet',
             'basil', 'fern', 'willow', 'laurel', 'honey', 'angel', 'lee', 'dale',
             'mason', 'hunter', 'carter', 'tanner', 'taylor', 'bailey', 'dean', 'glen',
             'earl', 'hank', 'victor', 'myrtle', 'chase', 'frank', 'lance', 'robin',
             'wren', 'finch', 'grant', 'ward', 'ford', 'reed', 'lane', 'wright',
             'walker', 'clark', 'baker', 'potter', 'fisher', 'weaver', 'miller',
             'cooper', 'turner', 'tyler', 'parker', 'porter', 'butler', 'harper', 'rose'}


def fetch(url):
    with urllib.request.urlopen(url, timeout=60) as r:
        return r.read().decode('utf-8', 'replace')


def load_raw(path, url):
    try:
        with open(path) as f:
            return f.read()
    except FileNotFoundError:
        print('downloading', url)
        data = fetch(url)
        with open(path, 'w') as f:
            f.write(data)
        return data


def main():
    base_raw = load_raw('/tmp/g10k.txt', URLS['base'])
    base = {w for w in base_raw.splitlines() if RE.match(w)}
    enable1 = {w for w in load_raw('/tmp/enable1.txt', URLS['enable1']).splitlines() if RE.match(w)}
    words = base & enable1

    # WordNet: keep only words that are nouns or verbs (base senses). This
    # drops adjectives, adverbs, pronouns, prepositions and unknown tokens.
    nltk.download('wordnet', quiet=True)
    from nltk.corpus import wordnet as wn
    from nltk.stem import WordNetLemmatizer
    words = {w for w in words if wn.synsets(w, pos='n') or wn.synsets(w, pos='v')}

    # Inflections: lemmatize as noun and as verb for every word; if either
    # base form differs, the word is a plural or past tense and must go.
    # Irregular plurals (people, men, ...) are lemmas themselves, so list them.
    lm = WordNetLemmatizer()

    def inflected(w):
        if w in IRREGULAR_PLURALS:
            return True
        if lm.lemmatize(w, 'n') != w:
            return True
        if lm.lemmatize(w, 'v') != w:
            return True
        return False

    words = {w for w in words if w in WHITELIST or not inflected(w)}

    baby = load_raw('/tmp/baby-names.csv', URLS['names']).splitlines()[1:]
    per_name = collections.defaultdict(float)
    for line in baby:
        parts = line.split(',')
        if len(parts) == 4:
            per_name[parts[1].strip('"').lower()] += float(parts[2])
    top_names = {n for n, _ in sorted(per_name.items(), key=lambda kv: -kv[1])[:1000]}

    removed = words & (top_names | MONTHS | DAYS | COUNTRIES | DEMONYMS | PLACES | PROFANITY | EXTRA_REMOVE)
    words = (words - removed) | (WHITELIST & words)

    out = sorted(words)
    counts = {L: sum(1 for w in out if len(w) == L) for L in range(MIN, MAX + 1)}
    print('total:', len(out), 'by length:', counts)
    print('removed sample:', ' '.join(sorted(removed)[:40]))

    js = ('// Common English nouns + infinitive verbs, lengths 4-6, no plurals, no proper nouns.\n'
          '// Built by build-words.py from google-10000-english (frequency) filtered through\n'
          '// ENABLE (valid words), WordNet noun/verb synsets, inflection and\n'
          '// name/place/profanity lists.\n'
          'const WORDS = ' + json.dumps(out) + ';\n'
          'if (typeof module !== "undefined" && module.exports) module.exports = WORDS;\n')
    with open('words.js', 'w') as f:
        f.write(js)
    print('wrote words.js with', len(out), 'words')


if __name__ == '__main__':
    main()
