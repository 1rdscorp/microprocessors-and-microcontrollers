/*
  Blue Pill Blink (STM32duino)
  Blinks the on-board LED of an STM32F103C8 "Blue Pill" board.

  The LED is on pin PC13 and is ACTIVE-LOW:
  writing LOW turns it ON, writing HIGH turns it OFF.

  Board: Generic STM32F1 series -> Board part number: BluePill F103C8
*/

void setup() {
  pinMode(PC13, OUTPUT);
}

void loop() {
  digitalWrite(PC13, LOW);   // LED on
  delay(500);
  digitalWrite(PC13, HIGH);  // LED off
  delay(500);
}
