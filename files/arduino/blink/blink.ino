/*
  Blink
  Turns the built-in LED on for one second, then off for one second, repeatedly.
  Works on almost every Arduino board (LED_BUILTIN is pin 13 on the Uno).
*/

void setup() {
  pinMode(LED_BUILTIN, OUTPUT);
}

void loop() {
  digitalWrite(LED_BUILTIN, HIGH);  // LED on
  delay(1000);                      // wait one second
  digitalWrite(LED_BUILTIN, LOW);   // LED off
  delay(1000);
}
