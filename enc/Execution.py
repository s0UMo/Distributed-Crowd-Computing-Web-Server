import os
from tkinter import Tk, filedialog, simpledialog, messagebox
from cryptography.hazmat.primitives import serialization

# 1. DIRECT PIPELINE MODULE IMPORTS
import aes256enc
import aes256dec
import dnaxorenc
import dnaxordec

# Import our ECDH utility functions
import ecdh_helper

# ----------------------------------------------------------------------
# 2. FILE ENCRYPTION PIPELINE WITH ECDH KEY DERIVATION
# ----------------------------------------------------------------------
def FileEncryption():
    """
    Pipeline: File -> DNA-XOR Pre-scramble -> AES-256-CBC -> .dnaenc file 
    Key Source: ECDH Shared Secret Key derived dynamically between Sender & Receiver.
    Saves output in the SAME directory as the source file.
    """
    file_path = filedialog.askopenfilename(
        title="Select Any File to Encrypt",
        filetypes=[("All Files", "*.*")]
    )
    if not file_path:
        print("[-] Cancelled: No file selected.")
        return

    file_dir = os.path.dirname(file_path)

    print("\n[*] Starting Public Key Exchange Processing...")
    
    # Generate Sender (Alice) Keypair
    sender_private_key, sender_public_key = ecdh_helper.generate_ecdh_keypair()
    
    messagebox.showinfo(
        "Key Exchange Action", 
        "Please select the Receiver's Public Key (.pem file).\n\n"
        "(Note: If you don't have one yet, click 'Cancel' and the system will auto-generate a valid test key set for you.)"
    )
    
    pub_key_path = filedialog.askopenfilename(
        title="Select Receiver's Public Key (.pem)",
        filetypes=[("PEM Public Keys", "*.pem"), ("All Files", "*.*")]
    )
    
    try:
        if pub_key_path:
            with open(pub_key_path, "rb") as f:
                receiver_public_bytes = f.read()
            receiver_public_key = ecdh_helper.deserialize_public_key(receiver_public_bytes)
            print("[+] Successfully loaded external Receiver public key.")
        else:
            print("[*] Simulating Key Exchange: Generating full local test environment...")
            # Generate Mock Receiver (Bob) Keypair
            mock_receiver_private, mock_receiver_public = ecdh_helper.generate_ecdh_keypair()
            receiver_public_key = mock_receiver_public
            
            # 1. EXPORT SENDER (ALICE) KEYS
            with open(os.path.join(file_dir, "sender_private_key.pem"), "wb") as f:
                f.write(sender_private_key.private_bytes(
                    encoding=serialization.Encoding.PEM,
                    format=serialization.PrivateFormat.PKCS8,
                    encryption_algorithm=serialization.NoEncryption()
                ))
            with open(os.path.join(file_dir, "sender_public_key.pem"), "wb") as f:
                f.write(ecdh_helper.serialize_public_key(sender_public_key))
            
            # 2. EXPORT RECEIVER (BOB) KEYS 
            with open(os.path.join(file_dir, "receiver_private_key.pem"), "wb") as f:
                f.write(mock_receiver_private.private_bytes(
                    encoding=serialization.Encoding.PEM,
                    format=serialization.PrivateFormat.PKCS8,
                    encryption_algorithm=serialization.NoEncryption()
                ))
            with open(os.path.join(file_dir, "receiver_public_key.pem"), "wb") as f:
                f.write(ecdh_helper.serialize_public_key(mock_receiver_public))
            
            print(f"[+] Saved ALL simulated test keys in folder: {file_dir}")

        # Derive the shared key
        ecdh_derived_password = ecdh_helper.compute_shared_password(sender_private_key, receiver_public_key)
        
        print(f"[+] Target File: {os.path.basename(file_path)}")
        print("[*] Running Encryption Pipeline (DNA-XOR Pre-scramble + AES-256-CBC)...")
        
        with open(file_path, "rb") as f:
            raw_data = f.read()
            
        dna_payload = dnaxorenc.mode2_encrypt(raw_data, ecdh_derived_password)
        
        output_filename = os.path.basename(file_path) + ".dnaenc"
        final_output_path = os.path.join(file_dir, output_filename)
        
        dnaxorenc.write_output(final_output_path, "2", dna_payload)
        
        messagebox.showinfo(
            "Encryption Success",
            f"Hybrid Pipeline Complete!\n\nAll Keys and Encrypted files are saved side-by-side."
        )
        print(f"[+] Encrypted file saved to:\n    {final_output_path}")

    except Exception as e:
        messagebox.showerror("Encryption Failed", f"Error: {str(e)}")
        print(f"[-] Encryption error: {e}")


# ----------------------------------------------------------------------
# 3. FILE DECRYPTION PIPELINE WITH ECDH KEY DERIVATION
# ----------------------------------------------------------------------
def FileDecryption():
    """
    Pipeline: .dnaenc file -> AES-256-CBC Decrypt -> DNA-XOR Unscramble -> Original file
    Key Source: ECDH Shared Secret Key derived between Receiver & Sender
    Saves output side-by-side with original file using a unique name.
    """
    file_path = filedialog.askopenfilename(
        title="Select Encrypted File (.dnaenc)",
        filetypes=[("DNA-Encrypted Files", "*.dnaenc"), ("All Files", "*.*")]
    )
    if not file_path:
        print("[-] Cancelled: No file selected.")
        return
        
    file_dir = os.path.dirname(file_path)

    print("\n[*] Starting Decryption Key Resolution...")
    
    messagebox.showinfo(
        "Key Exchange Action", 
        "Please select the Sender's Public Key (.pem file) to resolve the key agreement protocol."
    )
    
    pub_key_path = filedialog.askopenfilename(
        title="Select Sender's Public Key (.pem)",
        filetypes=[("PEM Public Keys", "*.pem"), ("All Files", "*.*")]
    )

    if not pub_key_path:
        print("[-] Cancelled: Sender Public Key required.")
        return

    try:
        # Load the Sender Public Key from disk
        with open(pub_key_path, "rb") as f:
            sender_public_bytes = f.read()
        sender_public_key = ecdh_helper.deserialize_public_key(sender_public_bytes)
        
        # Load the matching Receiver Private Key from disk
        messagebox.showinfo("Private Key Action", "Please select Your Private Key (.pem file).")
        priv_key_path = filedialog.askopenfilename(title="Select Your Private Key (.pem)")
        
        if not priv_key_path:
            print("[-] Cancelled: Receiver Private Key required.")
            return
            
        with open(priv_key_path, "rb") as f:
            receiver_private_bytes = f.read()
        receiver_private_key = serialization.load_pem_private_key(receiver_private_bytes, password=None)

        # Derive the exact same shared mathematical key: (Receiver Private * Sender Public)
        ecdh_derived_password = ecdh_helper.compute_shared_password(receiver_private_key, sender_public_key)

        print(f"[+] Target File: {os.path.basename(file_path)}")
        print("[*] Running Decryption Pipeline...")

        # Read the raw DNA structural formatting block from the file
        mode, dna_payload = dnaxorenc.read_output(file_path)
        
        # Process integrated decryption using our cleanly matched ECDH password
        original_data = dnaxorenc.mode2_decrypt(dna_payload, ecdh_derived_password)
        
        base_name = os.path.basename(file_path)
        if base_name.endswith(".dnaenc"):
            clean_name = base_name[:-7]  # Drops '.dnaenc' safely
        else:
            clean_name = base_name
            
        name_part, ext_part = os.path.splitext(clean_name)
        output_filename = f"{name_part}_recovered{ext_part}"
        final_output_path = os.path.join(file_dir, output_filename)
        
        with open(final_output_path, "wb") as f:
            f.write(original_data)
            
        messagebox.showinfo(
            "Decryption Success",
            f"Hybrid Decryption Pipeline Complete via ECDH Match!\n\n"
            f"Saved In Folder:\n{file_dir}\n\n"
            f"Recovered File:\n{output_filename}"
        )
        print(f"[+] Original file restored to:\n    {final_output_path}")
        
    except ValueError as e:
        messagebox.showerror(
            "Wrong Password / Key Mismatch",
            f"Decryption failed — key derivation points do not match or file structure is corrupt.\n\n"
            f"Details: {str(e)}"
        )
        print(f"[-] Decryption verification failure: {e}")
    except Exception as e:
        messagebox.showerror(
            "Decryption Failed", 
            f"An unexpected error occurred during processing:\n\n{str(e)}"
        )
        print(f"[-] Unexpected error: {e}")


# ----------------------------------------------------------------------
# 4. ENTRY POINT — Direct Prompt Action Input
# ----------------------------------------------------------------------
if __name__ == "__main__":
    root = Tk()
    root.withdraw()
    root.attributes('-topmost', True)

    choice = simpledialog.askstring(
        "Select Action",
        "Type   E   to Encrypt  or  D  to Decrypt:"
    )
    root.destroy()

    if choice and choice.strip().upper() == "E":
        FileEncryption()
    elif choice and choice.strip().upper() == "D":
        FileDecryption()
    else:
        print("[-] Cancelled or invalid selection. Exiting.")