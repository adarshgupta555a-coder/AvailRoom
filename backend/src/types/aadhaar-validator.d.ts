declare module "aadhaar-validator" {
  const validator: {
    isValidNumber(aadhaarNumber: string): boolean;
    isValidVID(virtualId: string): boolean;
  };
  export default validator;
}
