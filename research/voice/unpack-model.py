"""Extract one pinned model archive to a new staging directory."""
import json
from pathlib import Path, PurePosixPath
import shutil
import sys
import tarfile


def unpack(source, target, root_name, maximum_bytes):
    with tarfile.open(source, "r:bz2") as archive:
        names = set()
        total = 0
        for member in archive:
            path = PurePosixPath(member.name)
            parts = path.parts
            if (not parts or parts[0] != root_name or
                    any(part in {"..", "."} or ":" in part or "\\" in part for part in parts) or
                    not (member.isfile() or member.isdir())):
                raise ValueError("Unexpected entry in model archive.")
            if len(parts) == 1 and member.isdir():
                continue
            relative = Path(*parts[1:])
            normalized = relative.as_posix().casefold()
            if normalized in names or any(part.rstrip(" .") != part or Path(part).is_reserved()
                                          for part in relative.parts):
                raise ValueError("Ambiguous archive file name.")
            names.add(normalized)
            destination = target / relative
            if member.isdir():
                destination.mkdir(parents=True, exist_ok=True)
                continue
            total += member.size
            if total > maximum_bytes:
                raise ValueError("Archive exceeds the reviewed expanded size.")
            destination.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(member) as origin, destination.open("xb") as output:
                shutil.copyfileobj(origin, output)
        if total != maximum_bytes:
            raise ValueError("Archive expanded size differs from the reviewed size.")


if __name__ == "__main__":
    source, target, root_name, maximum_bytes = sys.argv[1:]
    unpack(Path(source), Path(target), root_name, int(maximum_bytes))
    print(json.dumps({"ready": True}), flush=True)
