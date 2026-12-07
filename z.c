
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

void access_panel() {
    puts("\n[+] System access initialized.");
    puts("[+] Welcome to the restricted panel.");
    puts("[+] Access level: Authorized");
}

int main() {
    char username[24];
    volatile int access_code = 0;
    int attempts = 0;
    const int max_attempts = 5;

    puts("================================");
    puts("           USER PORTAL");
    puts("================================");

    while (attempts < max_attempts) {

        printf("\nUsername: ");

        if (scanf("%23s", username) != 1) {
            puts("[-] Invalid input.");
            break;
        }

        attempts++;

        if (access_code == 0x484E55) {
            access_panel();
            return 0;
        }

        printf("\nHello, %s.\n", username);
        puts("[-] Access denied.");
        printf("[*] Attempts remaining: %d\n",
               max_attempts - attempts);
    }

    puts("\n[!] Session ended.");
    return 0;
}
