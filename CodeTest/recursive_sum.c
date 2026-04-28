#include <stdio.h>

// 递归实现 1 + 2 + ... + n
int sum(int n) {
    if (n <= 0) return 0;
    return n + sum(n - 1);
}

int main() {
    int n = 100;
    printf("1+2+...+%d = %d\n", n, sum(n));
    return 0;
}
