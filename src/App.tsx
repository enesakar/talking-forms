import { TalkingForm } from "./lib";

function App() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <TalkingForm
        endpoint="/api/chat"
        voiceEndpoint="/api/voice"
        context="Coffee shop order"
        fields={[
          {
            name: "name",
            label: "Name",
            type: "text",
            required: true,
            placeholder: "Name for the order",
          },
          {
            name: "drink",
            label: "Drink",
            type: "select",
            required: true,
            options: ["Espresso", "Cappuccino", "Americano"],
          },
          {
            name: "size",
            label: "Size",
            type: "select",
            required: true,
            options: ["Small", "Medium", "Large"],
          },
        ]}
        onSubmit={(data) => {
          console.log("Order placed:", data);
          alert(`${data.size} ${data.drink} for ${data.name} coming right up!`);
        }}
      />
    </div>
  );
}

export default App;
