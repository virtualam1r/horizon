"""Keep documentation frames out of traveler inputs, even when renamed."""
import hashlib

# Fixed SHA-256 fingerprints. Rendering never reads the documentation directory.
REFERENCE_DIGESTS = {
    '2d9ea00f6a90b6f25593426b3f0f9b5e572d5cce8a20f028f0b8d1c9869888e2',  # cover
    '7ee271b8fbf0f0a008165346396afa1b4a505e05662fa87c6e35775c83c04b36',  # finale
    '64bfe69d254d95dc5323b16d876d7efa89842e713751a4f56b30c45b9ecdbdef',  # flight
    'c65a6b334f7937487f3c81785d3d63eeba338ed48cbf2fcde0226039c616441e',  # pair
    'eff4916bde3587ab17b4b73db3a9c5f01cce8237c637a5c5c7c3f7e41c19635e',  # single
    '4693d37deb6032ed845834d13d1d5ed35e178985caae02cb1eee8a660a1637fa',  # triple
}


def traveler_digest(path):
    digest = hashlib.sha256(path.read_bytes())
    if digest.hexdigest() in REFERENCE_DIGESTS:
        raise ValueError('Documentation frame detected. Choose a photo from this traveler instead.')
    return digest.digest()
