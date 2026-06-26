import os
import hashlib
from tkinter import Tk, filedialog, simpledialog, messagebox
from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad

def get_user_inputs():
    """Opens GUI dialogs to select the encrypted file and input the key."""
    root = Tk()
    root.withdraw()

    # 1. Select the encrypted file
    file_path = filedialog.askopenfilename(
        title="Select Encrypted File (.enc)", 
        filetypes=[("Encrypted Files", "*.enc"), ("All Files", "*.*")]
    )
    if not file_path:
        messagebox.showwarning("Cancelled", "No file selected. Exiting.")
        return None, None

    # 2. Get the decryption key
    key_text = simpledialog.askstring("Input Key", "Enter the decryption key:", show='*')
    if not key_text:
        messagebox.showwarning("Cancelled", "No key provided. Exiting.")
        return None, None

    return file_path, key_text

def decrypt_file(file_path, key_text):
    try:
        # Derive the same 32-byte key using SHA-256
        key = hashlib.sha256(key_text.encode()).digest()
        
        # Read the encrypted file data
        with open(file_path, 'rb') as f:
            file_data = f.read()

        # The first 16 bytes of the file are the Initialization Vector (IV)
        iv = file_data[:16]
        # The remaining bytes are the actual ciphertext
        ciphertext = file_data[16:]

        # Initialize AES cipher in CBC mode using the extracted IV
        cipher = AES.new(key, AES.MODE_CBC, iv)

        # Decrypt the ciphertext
        decrypted_padded_data = cipher.decrypt(ciphertext)

        # Remove the padding that was added during encryption
        original_data = unpad(decrypted_padded_data, AES.block_size)

        # Create the output file path by removing the ".enc" extension if present
        if file_path.endswith('.enc'):
            output_file_path = file_path[:-4]
        else:
            output_file_path = file_path + ".decrypted"

        # Save the restored data back to a file
        with open(output_file_path, 'wb') as f:
            f.write(original_data)

        messagebox.showinfo("Success", f"File decrypted successfully!\nSaved as: {output_file_path}")
        print(f"[+] Decrypted file saved to: {output_file_path}")

    except ValueError:
        # 'unpad' throws a ValueError if the key is incorrect or data is corrupted
        messagebox.showerror("Error", "Decryption failed. Incorrect key or corrupted file.")
    except Exception as e:
        messagebox.showerror("Error", f"An error occurred: {str(e)}")

if __name__ == "__main__":
    file_path, key_text = get_user_inputs()
    if file_path and key_text:
        decrypt_file(file_path, key_text)