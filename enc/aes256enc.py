
import hashlib
from tkinter import Tk, filedialog, simpledialog, messagebox
from Crypto.Cipher import AES
from Crypto.Util.Padding import pad


def get_user_inputs():
    root = Tk()
    root.withdraw()
    root.attributes('-topmost', True)

    file_path = filedialog.askopenfilename(
        title="Select Any File To Encrypt",
        filetypes=[("All Files", "*.*")]
    )

    if not file_path:
        return None, None

    key_text = simpledialog.askstring(
        "Encryption Password",
        "Enter password:",
        show="*"
    )

    if not key_text:
        return None, None

    return file_path, key_text


def encrypt_file(file_path, key_text):
    try:
        # AES-256 key
        key = hashlib.sha256(
            key_text.encode("utf-8")
        ).digest()

        # Read file
        with open(file_path, "rb") as f:
            file_data = f.read()

        # Create AES CBC cipher
        cipher = AES.new(key, AES.MODE_CBC)

        iv = cipher.iv

        encrypted_data = cipher.encrypt(
            pad(file_data, AES.block_size)
        )

        output_file = file_path + ".enc"

        with open(output_file, "wb") as f:
            f.write(iv)
            f.write(encrypted_data)

        print("Encrypted file:", output_file)

        messagebox.showinfo(
            "Success",
            f"Encrypted successfully!\n\n{output_file}"
        )

    except Exception as e:
        print("ERROR:", e)
        messagebox.showerror(
            "Encryption Error",
            str(e)
        )


if __name__ == "__main__":
    file_path, key_text = get_user_inputs()

    if file_path and key_text:
        encrypt_file(file_path, key_text)