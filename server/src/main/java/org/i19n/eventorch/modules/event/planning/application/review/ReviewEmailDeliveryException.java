package org.i19n.eventorch.modules.event.planning.application.review;

public class ReviewEmailDeliveryException extends RuntimeException {

    public ReviewEmailDeliveryException(String message) {
        super(message);
    }

    public ReviewEmailDeliveryException(String message, Throwable cause) {
        super(message, cause);
    }
}
