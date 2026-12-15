#!/usr/bin/env python3
"""Initialize a new local Hoopaad deployment; never overwrite existing state."""
import getpass,json,os,secrets,shutil
from pathlib import Path
from urllib.parse import urlsplit
import bcrypt

root=Path(__file__).resolve().parent
local=Path(os.environ.get("HOOPAAD_DATA_DIR",str(root/"local"))).resolve()
origin=input("Public HTTPS origin (e.g. https://example.com): ").strip().rstrip("/")
parsed=urlsplit(origin)
if parsed.scheme!="https" or not parsed.hostname or parsed.path or parsed.query or parsed.fragment or parsed.username or parsed.password:
    raise SystemExit("Supply an HTTPS origin, without path, credentials or query.")
pw=getpass.getpass("New admin password: ").encode()
if not 12<=len(pw)<=72:
    raise SystemExit("Use 12 to 72 UTF-8 bytes.")
if pw!=getpass.getpass("Confirm password: ").encode():
    raise SystemExit("Passwords do not match.")
os.umask(0o077)
local.mkdir(mode=0o700,parents=True,exist_ok=False)
config=json.loads((root/"examples/config.json").read_text())
config["public_origin"]=origin
(local/"config.json").write_text(json.dumps(config,indent=2)+"\n")
shutil.copyfile(root/"examples/architecture.svg",local/"architecture.svg")
(local/"admin.bcrypt").write_bytes(bcrypt.hashpw(pw,bcrypt.gensalt()))
(local/"session.key").write_bytes(secrets.token_bytes(32))
print("Initialized local deployment. Edit config.json and architecture.svg in the private data directory.")
