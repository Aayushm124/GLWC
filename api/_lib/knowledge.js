// Store knowledge the chatbot can retrieve alongside products.
// Only facts that are true for GLCW belong here: the assistant treats every
// entry as authoritative. Add your own FAQ entries (delivery times, custom
// orders, materials, bulk pricing, returns) in the same shape.

module.exports = [
  {
    id: "about",
    title: "About Gupta Laser Cutting Works",
    text:
      "Gupta Laser Cutting Works (GLCW) makes laser-cut products such as custom mousepads, LED décor and home accessories. The website glcw.in showcases the products.",
  },
  {
    id: "how-to-buy",
    title: "How to buy",
    text:
      "Orders are not placed on glcw.in itself. Each product page has buttons that take the customer to the product's Amazon listing and, where available, its Meesho listing, where they complete the purchase. Payment, delivery and returns follow that marketplace's process.",
  },
  {
    id: "contact",
    title: "Contact and custom requests",
    text:
      "Customers can reach GLCW through the Contact page at glcw.in/contact or on Instagram at @glcw.in (https://www.instagram.com/glcw.in). Questions about custom designs or anything not listed on the site should go there.",
  },
];
