import hashlib
import struct
from tkinter import Tk, filedialog, simpledialog, messagebox, Toplevel, Label, Button, StringVar, Radiobutton, Frame
from Crypto.Cipher import AES
from Crypto.Util.Padding import pad, unpad



_BASE_FOR_BITS = {0b00: "A", 0b01: "T", 0b10: "G", 0b11: "C"}
_BITS_FOR_BASE = {v: k for k, v in _BASE_FOR_BITS.items()}


def bytes_to_dna(data: bytes) -> str:
    
    out_chars = []
    for byte in data:
        
        out_chars.append(_BASE_FOR_BITS[(byte >> 6) & 0b11])
        out_chars.append(_BASE_FOR_BITS[(byte >> 4) & 0b11])
        out_chars.append(_BASE_FOR_BITS[(byte >> 2) & 0b11])
        out_chars.append(_BASE_FOR_BITS[byte & 0b11])
    return "".join(out_chars)


def dna_to_bytes(dna: str) -> bytes:
    
    if len(dna) % 4 != 0:
        raise ValueError("DNA sequence length must be a multiple of 4.")
    out = bytearray()
    for i in range(0, len(dna), 4):
        chunk = dna[i:i + 4]
        byte = 0
        for base in chunk:
            byte = (byte << 2) | _BITS_FOR_BASE[base]
        out.append(byte)
    return bytes(out)


def derive_dna_keystream(password: str, length_in_bases: int) -> str:
    
    seed = password.encode("utf-8")
    blocks = []
    counter = 0
    total_bytes_needed = (length_in_bases + 3) // 4  # 4 bases per byte
    produced = 0
    while produced < total_bytes_needed:
        h = hashlib.sha256(seed + counter.to_bytes(4, "big")).digest()
        blocks.append(h)
        produced += len(h)
        counter += 1
    key_bytes = b"".join(blocks)[:total_bytes_needed]
    return bytes_to_dna(key_bytes)[:length_in_bases]


def dna_xor(seq_a: str, seq_b: str) -> str:
    
    if len(seq_a) != len(seq_b):
        raise ValueError("DNA sequences must be the same length to XOR.")
    out_chars = []
    for a, b in zip(seq_a, seq_b):
        xored_bits = _BITS_FOR_BASE[a] ^ _BITS_FOR_BASE[b]
        out_chars.append(_BASE_FOR_BITS[xored_bits])
    return "".join(out_chars)


def aes_key_from_password(password: str) -> bytes:
    return hashlib.sha256(password.encode("utf-8")).digest()


def aes_encrypt_bytes(data: bytes, password: str) -> bytes:
    key = aes_key_from_password(password)
    cipher = AES.new(key, AES.MODE_CBC)
    iv = cipher.iv
    ct = cipher.encrypt(pad(data, AES.block_size))
    return iv + ct  


def aes_decrypt_bytes(data: bytes, password: str) -> bytes:
    key = aes_key_from_password(password)
    iv = data[:16]
    ct = data[16:]
    cipher = AES.new(key, AES.MODE_CBC, iv=iv)
    return unpad(cipher.decrypt(ct), AES.block_size)



MAGIC = "DNAX1:"  
MODE_LABELS = {
    "1": "AES then DNA-wrap",
    "2": "DNA-XOR then AES",
    "3": "Pure DNA-XOR (demo only, not secure)",
}


def write_output(path: str, mode: str, dna_payload: str):
    with open(path, "w", encoding="utf-8") as f:
        f.write(MAGIC + mode + ":" + dna_payload)


def read_output(path: str):
    with open(path, "r", encoding="utf-8") as f:
        content = f.read()
    if not content.startswith(MAGIC):
        raise ValueError("This file was not produced by this tool (bad header).")
    rest = content[len(MAGIC):]
    mode, dna_payload = rest.split(":", 1)
    if mode not in MODE_LABELS:
        raise ValueError(f"Unknown mode marker '{mode}' in file.")
    return mode, dna_payload



def mode1_encrypt(file_data: bytes, password: str) -> str:
    aes_blob = aes_encrypt_bytes(file_data, password)
    return bytes_to_dna(aes_blob)


def mode1_decrypt(dna_payload: str, password: str) -> bytes:
    aes_blob = dna_to_bytes(dna_payload)
    return aes_decrypt_bytes(aes_blob, password)


def mode2_encrypt(file_data: bytes, password: str) -> str:
    dna_plain = bytes_to_dna(file_data)
    keystream = derive_dna_keystream(password, len(dna_plain))
    scrambled_dna = dna_xor(dna_plain, keystream)
    scrambled_bytes = dna_to_bytes(scrambled_dna)
    aes_blob = aes_encrypt_bytes(scrambled_bytes, password)
    return bytes_to_dna(aes_blob)


def mode2_decrypt(dna_payload: str, password: str) -> bytes:
    aes_blob = dna_to_bytes(dna_payload)
    scrambled_bytes = aes_decrypt_bytes(aes_blob, password)
    scrambled_dna = bytes_to_dna(scrambled_bytes)
    keystream = derive_dna_keystream(password, len(scrambled_dna))
    dna_plain = dna_xor(scrambled_dna, keystream)
    return dna_to_bytes(dna_plain)


def mode3_encrypt(file_data: bytes, password: str) -> str:
    dna_plain = bytes_to_dna(file_data)
    keystream = derive_dna_keystream(password, len(dna_plain))
    return dna_xor(dna_plain, keystream)


def mode3_decrypt(dna_payload: str, password: str) -> bytes:
    keystream = derive_dna_keystream(password, len(dna_payload))
    dna_plain = dna_xor(dna_payload, keystream)
    return dna_to_bytes(dna_plain)


ENCRYPTORS = {"1": mode1_encrypt, "2": mode2_encrypt, "3": mode3_encrypt}
DECRYPTORS = {"1": mode1_decrypt, "2": mode2_decrypt, "3": mode3_decrypt}



def choose_mode_and_action(root):
    
    result = {"action": None, "mode": None}

    win = Toplevel(root)
    win.title("DNA / AES-256 Crypto Tool")
    win.attributes("-topmost", True)
    win.resizable(False, False)

    Label(win, text="DNA / AES-256 Hybrid Encryption Tool",
          font=("Segoe UI", 12, "bold")).pack(padx=16, pady=(14, 4))

    Label(
        win,
        text="Mode 3 is a demo XOR cipher only \u2014 it is NOT secure.\n"
             "Use mode 1 or 2 for anything you actually need to protect.",
        fg="#a33", justify="center", font=("Segoe UI", 9)
    ).pack(padx=16, pady=(0, 10))

    mode_var = StringVar(value="2")
    mode_frame = Frame(win)
    mode_frame.pack(padx=16, anchor="w")
    Radiobutton(mode_frame, text="1: AES-256-CBC, then DNA-wrap (secure)",
                variable=mode_var, value="1").pack(anchor="w")
    Radiobutton(mode_frame, text="2: DNA-XOR pre-scramble, then AES-256-CBC (secure)",
                variable=mode_var, value="2").pack(anchor="w")
    Radiobutton(mode_frame, text="3: Pure DNA-XOR only (DEMO \u2014 not secure)",
                variable=mode_var, value="3").pack(anchor="w")

    btn_frame = Frame(win)
    btn_frame.pack(pady=16)

    def pick(action):
        result["action"] = action
        result["mode"] = mode_var.get()
        win.destroy()

    Button(btn_frame, text="Encrypt a file", width=16,
           command=lambda: pick("encrypt")).grid(row=0, column=0, padx=6)
    Button(btn_frame, text="Decrypt a file", width=16,
           command=lambda: pick("decrypt")).grid(row=0, column=1, padx=6)

    win.update_idletasks()
    win.grab_set()
    root.wait_window(win)
    return result["action"], result["mode"]


def get_password(prompt="Enter password:"):
    return simpledialog.askstring("Password", prompt, show="*")


def run_encrypt(mode):
    file_path = filedialog.askopenfilename(
        title="Select file to encrypt",
        filetypes=[("All Files", "*.*")]
    )
    if not file_path:
        return

    password = get_password()
    if not password:
        return

    try:
        with open(file_path, "rb") as f:
            data = f.read()

        dna_payload = ENCRYPTORS[mode](data, password)
        output_path = file_path + ".dnaenc"
        write_output(output_path, mode, dna_payload)

        messagebox.showinfo(
            "Success",
            f"Encrypted with mode {mode}: {MODE_LABELS[mode]}\n\nSaved to:\n{output_path}"
        )
        print("Encrypted file:", output_path)

    except Exception as e:
        messagebox.showerror("Encryption Error", str(e))
        print("ERROR:", e)


def run_decrypt(_unused_mode):
    file_path = filedialog.askopenfilename(
        title="Select .dnaenc file to decrypt",
        filetypes=[("DNA-encrypted files", "*.dnaenc"), ("All Files", "*.*")]
    )
    if not file_path:
        return

    password = get_password("Enter password to decrypt:")
    if not password:
        return

    try:
        mode, dna_payload = read_output(file_path)
        plaintext = DECRYPTORS[mode](dna_payload, password)

        if file_path.endswith(".dnaenc"):
            output_path = file_path[: -len(".dnaenc")] + ".dec"
        else:
            output_path = file_path + ".dec"

        with open(output_path, "wb") as f:
            f.write(plaintext)

        messagebox.showinfo(
            "Success",
            f"Decrypted using mode {mode}: {MODE_LABELS[mode]}\n\nSaved to:\n{output_path}"
        )
        print("Decrypted file:", output_path)

    except Exception as e:
        
        messagebox.showerror(
            "Decryption Error",
            f"{e}\n\nThis usually means the password was wrong, "
            f"or the file is not a valid .dnaenc file."
        )
        print("ERROR:", e)


def main():
    root = Tk()
    root.withdraw()
    root.attributes("-topmost", True)

    action, mode = choose_mode_and_action(root)
    if not action:
        return

    if action == "encrypt":
        run_encrypt(mode)
    else:
        run_decrypt(mode)

    root.destroy()


if __name__ == "__main__":
    main()