"""Shared year-in-review policies. One timing unit is 15 frames at 60 fps."""
LIMITS = {15: 10, 30: 30, 45: 50, 59: 70}


def destinations(home, stops):
    def city(place):
        return tuple(' '.join(place[k].casefold().split()) for k in ('city', 'region'))

    def point(place):
        return tuple(round(float(place[k]), 4) for k in ('latitude', 'longitude'))

    cities, points = set(), set()
    for stop in stops:
        if city(stop) == city(home) or point(stop) == point(home):
            raise ValueError('Home is the origin. Leave it out of the destination list.')
        cities.add(city(stop))
        points.add(point(stop))
    if min(len(cities), len(points)) < 2:
        raise ValueError('Include at least 2 distinct destinations away from home. Repeat visits count once.')


def timing(sizes):
    if len(sizes) < 2:
        raise ValueError('A year in review needs at least 2 destinations.')
    if any(type(n) is not int or not 1 <= n <= 8 for n in sizes):
        raise ValueError('Choose 1–8 photos per stop.')
    count = sum(sizes)
    if count < 5:
        raise ValueError(f'Choose at least 5 photos. Add {5-count} more.')
    # Four seconds of bookends, five units per flight and at least three
    # units per layout. Photos from different stops never share a layout.
    fixed = 16 + 5 * len(sizes)
    panels = sum((n+2)//3 for n in sizes)
    return count, fixed, panels


def capacity(seconds, sizes):
    count, fixed, panels = timing(sizes)
    if type(seconds) is not int or seconds not in LIMITS:
        raise ValueError('Choose auto, 15, 30, 45 or 59 seconds.')
    if count > LIMITS[seconds]:
        raise ValueError(f'{count} photos exceed the {seconds}s limit of {LIMITS[seconds]}. Trim the set or use a longer cut.')
    slots = (4*seconds - fixed)//3
    if panels > slots:
        raise ValueError(f'This route needs {panels} layouts with room for {max(0, slots)}. Use a longer cut or fewer stops.')


def recommend(sizes):
    count, fixed, panels = timing(sizes)
    # Target 0.75 s per photo before grouping. If the longest format
    # needs split panels, retain every pick as long as the layouts fit.
    for length, limit in LIMITS.items():
        if count <= limit and fixed + 3*count <= 4*length:
            return length
    if count > 70 or fixed + 3*panels > 4*59:
        raise ValueError('The selection exceeds a 59s reel. Choose fewer photos or stops, or split the year into two parts.')
    return 59
