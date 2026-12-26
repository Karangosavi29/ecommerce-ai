import { Queue } from "bullmq";
import { queueConnection } from "../config/redis.js";

// One queue for all email jobs
const emailQueue = new Queue("emailQueue", {
    connection: queueConnection,
    defaultJobOptions: {
        attempts:  3,      // retry 3 times if fails
        backoff: {
            type:  "exponential",
            delay: 5000,   // wait 5s, 10s, 20s between retries
        },
        removeOnComplete: true,  // clean up after success
        removeOnFail:     false, // keep failed jobs for debugging
    },
});

// Deliberately not awaited: an email problem must never fail or stall an order or payment.
const enqueue = (name, data) => {
    emailQueue
        .add(name, data)
        .catch((err) => console.error(`Could not queue ${name} for order ${data.orderId}:`, err.message));
};

const addOrderConfirmationJob = (data) => enqueue("order_created", data);
const addPaymentSuccessJob = (data) => enqueue("payment_success", data);
const addOrderShippedJob = (data) => enqueue("order_shipped", data);

export {
    emailQueue,
    addOrderConfirmationJob,
    addPaymentSuccessJob,
    addOrderShippedJob,
};