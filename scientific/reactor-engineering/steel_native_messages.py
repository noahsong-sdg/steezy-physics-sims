"""Recover selected CSV messages from OpenMC's fixed-width console output."""


def stage_messages(log):
    lines = log.splitlines()
    records = []
    index = 0
    while index < len(lines):
        line = lines[index]
        index += 1
        if not line.strip().startswith(('NEG_ADD,', 'NEG_FINAL,')):
            continue
        record = line.strip()
        while len(line) == 81 and line.startswith(' '):
            if index == len(lines):
                raise ValueError('Truncated native stage message.')
            line = lines[index]
            index += 1
            fragment = line.strip()
            if not line.startswith(' ') or not fragment or any(c.isspace() for c in fragment) or fragment.startswith(('NEG_ADD,','NEG_FINAL,')):
                raise ValueError('Invalid native stage continuation.')
            record += fragment
        records.append(record)
    return '\n'.join(records)


def typed_stage_messages(log):
    """Widen the native float32 source after its round-trip decimal decode."""
    import struct
    records = []
    for line in stage_messages(log).splitlines():
        parts = line.split(',')
        if parts[0] == 'NEG_ADD':
            if len(parts) != 14:
                raise ValueError('Invalid source-addition schema.')
            parts[5] = repr(struct.unpack('!f', struct.pack('!f', float(parts[5])))[0])
        records.append(','.join(parts))
    return '\n'.join(records)
