import os
import hashlib
from tkinter import Tk, filedialog, simpledialog, messagebox
from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad

# Standard DNA to Binary mapping dictionary (2 bits per nucleotide)
DNA_MAP = {'A': '00', 'C': '01', 'G': '10', 'T': '11'}

def read_output(file_path):
    """Reads the custom framework data safely from the .dnaenc target file."""
    with open(file_path, 'r', encoding='utf-8') as f:
        dna_content = f.read()
    # Mocking standard structure return; uses mode '2' as pipeline standard
    return "2", dna_content

def dna_to_bytes(dna_str: str) -> bytes:
    """Converts a DNA sequence string back into raw bytes."""
    dna_str = "".join(dna_str.upper().split())
    binary_str = "".join(DNA_MAP[base] for base in dna_str if base in DNA_MAP)
    
    if len(binary_str) % 8 != 0:
        raise ValueError("DNA string translation resulted in an invalid bit length (not a multiple of 8).")
        
    byte_arr = bytearray()
    for i in range(0, len(binary_str), 8):
        byte_arr.append(int(binary_str[i:i+8], 2))
        
    return bytes(byte_arr)

def xor_decrypt(data: bytes, key: bytes) -> bytes:
    """Applies a repeating-key XOR decryption to the given bytes."""
    decrypted = bytearray()
    for i in range(len(data)):
        decrypted.append(data[i] ^ key[i % len(key)])
    return bytes(decrypted)

def mode2_decrypt(dna_content: str, password: str) -> bytes:
    """
    Decryption handler targeted by Execution.py
    Processes: DNA String -> Byte Conversion -> XOR Decrypt -> AES Decrypt -> Raw Plaintext Data
    Uses the single password string for both stages to match the pipeline interface.
    """
    # 1. Transform DNA back to raw bytes
    xor_ciphertext = dna_to_bytes(dna_content)

    # 2. Derive keys from single global pipeline entry password
    xor_key_bytes = password.encode('utf-8')
    aes_ciphertext_with_iv = xor_decrypt(xor_ciphertext, xor_key_bytes)

    # 3. Handle AES layer decryption setup
    aes_key = hashlib.sha256(password.encode()).digest()
    
    if len(aes_ciphertext_with_iv) < 16:
        raise ValueError("Decrypted text data is too short to contain a valid IV.")

    iv = aes_ciphertext_with_iv[:16]
    ciphertext = aes_ciphertext_with_iv[16:]

    cipher = AES.new(aes_key, AES.MODE_CBC, iv)

    # 4. Final raw text compilation
    decrypted_padded_data = cipher.decrypt(ciphertext)
    original_data = unpad(decrypted_padded_data, AES.block_size)
    
    return original_data

def get_user_inputs():
    """Opens GUI dialogs to select the encrypted file and input the keys."""
    root = Tk()
    root.withdraw()

    file_path = filedialog.askopenfilename(
        title="Select Encrypted DNA File (.enc)", 
        filetypes=[("Encrypted Files", "*.enc"), ("Text Files", "*.txt"), ("All Files", "*.*")]
    )
    if not file_path:
        messagebox.showwarning("Cancelled", "No file selected. Exiting.")
        return None, None, None

    aes_key_text = simpledialog.askstring("Input AES Key", "Enter the main AES decryption key:", show='*')
    if not aes_key_text:
        messagebox.showwarning("Cancelled", "No AES key provided. Exiting.")
        return None, None, None

    xor_key_text = simpledialog.askstring("Input XOR Key", "Enter the secondary XOR key:", show='*')
    if not xor_key_text:
        messagebox.showwarning("Cancelled", "No XOR key provided. Exiting.")
        return None, None, None

    return file_path, aes_key_text, xor_key_text

def decrypt_file(file_path, aes_key_text, xor_key_text):
    try:
        _, dna_payload = read_output(file_path)
        # Fallback helper processing isolated key fields manually
        xor_key_bytes = xor_key_text.encode('utf-8')
        xor_ciphertext = dna_to_bytes(dna_payload)
        aes_ciphertext_with_iv = xor_decrypt(xor_ciphertext, xor_key_bytes)
        
        aes_key = hashlib.sha256(aes_key_text.encode()).digest()
        iv = aes_ciphertext_with_iv[:16]
        ciphertext = aes_ciphertext_with_iv[16:]
        cipher = AES.new(aes_key, AES.MODE_CBC, iv)
        original_data = unpad(cipher.decrypt(ciphertext), AES.block_size)

        if file_path.endswith('.enc'):
            output_file_path = file_path[:-4]
        else:
            output_file_path = file_path + ".decrypted"

        with open(output_file_path, 'wb') as f:
            f.write(original_data)

        messagebox.showinfo("Success", f"Pipeline decryption completed successfully!\nSaved as: {output_file_path}")
    except Exception as e:
        messagebox.showerror("Error", f"Decryption failed.\nDetails: {str(e)}")

if __name__ == "__main__":
    file_path, aes_key_text, xor_key_text = get_user_inputs()
    if file_path and aes_key_text and xor_key_text:
        decrypt_file(file_path, aes_key_text, xor_key_text)