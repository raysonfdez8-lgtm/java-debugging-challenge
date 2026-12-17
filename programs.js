// The five debugging programs. "expected" stays on the server only.
module.exports = [
  {
    id: 1, title: 'Array Sum',
    description: 'This program should add all numbers in the array. Fix the error so it prints the sum.',
    expected: 'Sum = 50',
    code: `public class Main {
    public static void main(String[] args) {
        int[] numbers = {5, 10, 15, 20}
        int sum = 0;
        for (int i = 0; i < numbers.length; i++) {
            sum += numbers[i];
        }
        System.out.println("Sum = " + sum);
    }
}`
  },
  {
    id: 2, title: 'Factorial',
    description: 'This program should print the factorial of 5 (5 x 4 x 3 x 2 x 1). The answer is wrong. Find the mistake in the loop.',
    expected: 'Factorial of 5 = 120',
    code: `public class Main {
    public static void main(String[] args) {
        int n = 5;
        int fact = 1;
        for (int i = 1; i < n; i++) {
            fact = fact * i;
        }
        System.out.println("Factorial of " + n + " = " + fact);
    }
}`
  },
  {
    id: 3, title: 'Even or Odd',
    description: 'This program should say whether each number from 1 to 5 is even or odd. It does not compile. Fix it.',
    expected: '1 is odd\n2 is even\n3 is odd\n4 is even\n5 is odd',
    code: `public class Main {
    public static void main(String[] args) {
        for (int num = 1; num <= 5; num++) {
            if (num % 2 = 0) {
                System.out.println(num + " is even");
            } else {
                System.out.println(num + " is odd");
            }
        }
    }
}`
  },
  {
    id: 4, title: 'Reverse a String',
    description: 'This program should print the word "debug" backwards. It compiles but crashes when it runs. Find out why.',
    expected: 'gubed',
    code: `public class Main {
    static String reverse(String text) {
        String result = "";
        for (int i = text.length(); i >= 0; i--) {
            result += text.charAt(i);
        }
        return result;
    }

    public static void main(String[] args) {
        System.out.println(reverse("debug"));
    }
}`
  },
  {
    id: 5, title: 'Largest Number',
    description: 'This program should print the largest number in the array. It prints the wrong answer. Fix the logic.',
    expected: 'Largest = 89',
    code: `public class Main {
    static int findMax(int[] arr) {
        int max = 0;
        for (int i = 0; i < arr.length; i++) {
            if (arr[i] < max) {
                max = arr[i];
            }
        }
        return max;
    }

    public static void main(String[] args) {
        int[] data = {12, 45, 7, 89, 23};
        System.out.println("Largest = " + findMax(data));
    }
}`
  }
];
